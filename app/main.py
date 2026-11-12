import logging
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import Depends, FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.graph.workflow import claim_graph
from app.services.pdf_loader import extract_pages

from app.api import auth, claims, documents
from app.api.deps import get_current_user
from app.db.models import Claim, ClaimDocument, User
from app.db.session import get_db
from app.services.claim_store import save_result
from app.services.file_storage import clean_filename, delete_file, init_storage, save_pdf

log = logging.getLogger("claims")
app = FastAPI(title="Claim Processing API")
init_storage()

app.include_router(auth.router)
app.include_router(claims.router)
app.include_router(documents.router)

# ======================= LIMITS (edit here) =======================
MAX_FILES = 20
MAX_FILE_MB = 20
# ==================================================================

# Exception class names that mean "the LLM service itself is not usable"
# (Ollama not running, connection refused, timeout, model not pulled ...)
LLM_ERROR_NAMES = {"ConnectionError", "ConnectError", "ConnectTimeout", "ReadTimeout", "ResponseError"}


# ------------------------------------------------------------------ consistent errors
class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str, details=None):
        self.status_code, self.code, self.message, self.details = status_code, code, message, details


def error_body(code: str, message: str, details=None) -> dict:
    return {"status": "error", "error": {"code": code, "message": message, "details": details}}


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return JSONResponse(status_code=exc.status_code, content=error_body(exc.code, exc.message, exc.details))


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    fields = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]
    return JSONResponse(status_code=422, content=error_body(
        "invalid_request", "The request is missing required fields or has invalid values.",
        {"fields": fields}))


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(status_code=exc.status_code,
                        content=error_body("http_error", str(exc.detail)),
                        headers=getattr(exc, "headers", None))


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    log.exception("Unhandled error")
    return JSONResponse(status_code=500, content=error_body(
        "internal_error", "An unexpected error occurred while processing the claim."))


def _is_llm_unavailable(exc: BaseException) -> bool:
    seen = set()
    while exc is not None and id(exc) not in seen:
        seen.add(id(exc))
        if type(exc).__name__ in LLM_ERROR_NAMES:
            return True
        exc = exc.__cause__ or exc.__context__
    return False


# ------------------------------------------------------------------ helpers
def _page_text(page) -> str:
    return page["text"] if isinstance(page, dict) else str(page)


async def _read_pages(files: List[UploadFile]) -> tuple[list, list]:
    if len(files) > MAX_FILES:
        raise ApiError(413, "too_many_files", f"At most {MAX_FILES} files per request.",
                        {"received": len(files)})

    pages = []
    blobs = []
    for f in files:
        data = await f.read()
        name = f.filename or "upload"
        if not data:
            raise ApiError(422, "empty_file", f"{name} is empty.", {"file": name})
        if len(data) > MAX_FILE_MB * 1024 * 1024:
            raise ApiError(413, "file_too_large", f"{name} is larger than {MAX_FILE_MB} MB.", {"file": name})
        if not data.startswith(b"%PDF-"):
            raise ApiError(422, "invalid_pdf", f"{name} is not a PDF file.", {"file": name})
        try:
            file_pages = extract_pages(data)
        except Exception as e:
            raise ApiError(422, "invalid_pdf", f"{name} could not be read (corrupt or password protected).",
                            {"file": name, "reason": str(e)[:200]})
        print(f"{name}: {len(file_pages)} pages")
        pages.extend(file_pages)
        blobs.append({"filename": clean_filename(name), "data": data, "page_count": len(file_pages)})

    if not pages:
        raise ApiError(422, "empty_pdf", "The uploaded PDFs contain no pages.")
    if not any(_page_text(p).strip() for p in pages):
        raise ApiError(422, "no_text_found",
                       "No readable text found. Scanned (image-only) PDFs are not supported yet.")
    return pages, blobs


def _initial_state(claim_id: str, pages: list) -> dict:
    return {
        "claim_id"          : claim_id,
        "pages"             : pages,
        "identity_pages"    : [],
        "discharge_pages"   : [],
        "bill_pages"        : [],
        "page_classification": {},
        "identity_info"     : None,
        "discharge_summary" : None,
        "itemized_bill"     : None,
        "final_output"      : None,
    }


async def _run_pipeline(claim_id: str, pages: list) -> dict:
    try:
        final_state = await claim_graph.ainvoke(_initial_state(claim_id, pages))
    except Exception as e:
        if _is_llm_unavailable(e):
            log.warning("LLM unavailable: %s", e)
            raise ApiError(503, "llm_unavailable",
                           "The language model is not reachable or the model is not installed. "
                           "Check that Ollama is running and the model has been pulled.",
                           {"reason": str(e)[:200]})
        log.exception("Pipeline failed")
        raise ApiError(500, "processing_failed", "The claim could not be processed.",
                       {"reason": str(e)[:200]})

    output = final_state.get("final_output")
    if not output:
        raise ApiError(500, "processing_failed", "The pipeline finished without producing a result.")

    classification = output.get("page_classification") or {}
    if classification and set(classification.values()) <= {"other"}:
        raise ApiError(422, "unsupported_document",
                       "None of the uploaded pages look like medical claim documents.",
                       {"page_classification": classification})
    return output


def _get_or_create_claim(db: Session, claim_id: str, user: User) -> Claim:
    claim = db.scalar(select(Claim).where(Claim.claim_id == claim_id))
    if claim and claim.user_id != user.id:
        # Same message either way, so you don't reveal who owns it
        raise ApiError(409, "claim_id_taken", "This claim ID is already in use.")
    if claim is None:
        claim = Claim(claim_id=claim_id, user_id=user.id)
        db.add(claim)
    claim.status = "processing"
    db.commit()           # commit BEFORE the slow LLM run, don't hold a transaction open
    db.refresh(claim)
    return claim

def _store_documents(db: Session, claim: Claim, user: User, blobs: list) -> None:
    saved = []
    try:
        for b in blobs:
            info = save_pdf(b["data"], user.id)
            saved.append(info)
            db.add(ClaimDocument(
                claim_pk=claim.id,
                filename=b["filename"],
                page_count=b["page_count"],
                storage_path=info.get("storage_path"),
                file_size=info.get("file_size"),
                sha256=info.get("sha256"),
            ))
        db.commit()
    except Exception:
        db.rollback()
        for info in saved:
            # don't leave orphan files behind
            delete_file(info["storage_path"])
        raise

# def _store_documents(db: Session, claim: Claim, user: User, blobs: list) -> None:
#     saved = []
#     try:
#         for b in blobs:
#             info = save_pdf(b["data"], user.id)
#             saved.append(info)
#             db.add(ClaimDocument(
#                 claim_pk=claim.id,
#                 filename=b["filename"],
#                 page_count=b["page_count"],
#                 **info,
#             ))
#         db.commit()
#     except Exception:
#         db.rollback()
#         for info in saved:
#             # don't leave orphan files behind
#             delete_file(info["storage_path"])
#         raise


async def _run_and_store(db: Session, claim: Claim, pages: list, filenames: list[str]) -> dict:
    try:
        output = await _run_pipeline(claim.claim_id, pages)
    except Exception:
        claim.status = "failed"
        db.commit()
        raise
    save_result(db, claim, output, filenames, len(pages))
    return output


# ------------------------------------------------------------------ routes
@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/process-claim")
async def process_claim_multi(
    files: List[UploadFile] = File(...),
    claim_id: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),    # protects the route
):
    claim_id = claim_id or f"CLAIM-{uuid.uuid4().hex[:8].upper()}"
    pages, blobs = await _read_pages(files)
    claim = _get_or_create_claim(db, claim_id, current_user)
    _store_documents(db, claim, current_user, blobs)
    output = await _run_and_store(db, claim, pages, [f.filename or "upload" for f in files])
    return {
        "claim_id"   : claim_id,
        "status"     : "processed",
        "timestamp"  : datetime.now(timezone.utc).isoformat(),
        "files"      : [f.filename for f in files],
        "total_pages": len(pages),
        **output,
    }


@app.post("/api/process")
async def process_claim(
    claim_id: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),    # protects the route
):
    pages, blobs = await _read_pages([file])
    claim = _get_or_create_claim(db, claim_id, current_user)
    _store_documents(db, claim, current_user, blobs)
    output = await _run_and_store(db, claim, pages, [file.filename or "upload"])
    return {
        "claim_id"   : claim_id,
        "status"     : "processed",
        "timestamp"  : datetime.now(timezone.utc).isoformat(),
        "total_pages": len(pages),
        **output,
    }