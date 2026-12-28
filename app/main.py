import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.services.pdf_loader import extract_pages

from app.api import auth, claims, documents
from app.api.deps import get_current_user
from app.db.models import Claim, ClaimDocument, User
from app.db.session import get_db
from app.services.file_storage import clean_filename, delete_file, init_storage, save_pdf
from app.services.pipeline import ApiError
from app.services.processor import process_claim_job, recover_interrupted_jobs

log = logging.getLogger("claims")


@asynccontextmanager
async def lifespan(app: FastAPI):
    recover_interrupted_jobs()      # claims stuck in queued/processing from a previous run -> failed
    yield


app = FastAPI(title="Claim Processing API", lifespan=lifespan)
init_storage()

app.include_router(auth.router)
app.include_router(claims.router)
app.include_router(documents.router)

# ======================= LIMITS (edit here) =======================
MAX_FILES = 20
MAX_FILE_MB = 20
# ==================================================================


# ------------------------------------------------------------------ consistent errors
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
        log.info("Read %s: %d pages", name, len(file_pages))
        pages.extend(file_pages)
        blobs.append({"filename": clean_filename(name), "data": data, "page_count": len(file_pages)})

    if not pages:
        raise ApiError(422, "empty_pdf", "The uploaded PDFs contain no pages.")
    if not any(_page_text(p).strip() for p in pages):
        raise ApiError(422, "no_text_found",
                       "No readable text found. Scanned (image-only) PDFs are not supported yet.")
    return pages, blobs


def _get_or_create_claim(db: Session, claim_id: str, user: User) -> Claim:
    claim = db.scalar(select(Claim).where(Claim.claim_id == claim_id))
    if claim and claim.user_id != user.id:
        # Same message either way, so you don't reveal who owns it
        raise ApiError(409, "claim_id_taken", "This claim ID is already in use.")
    if claim and claim.status in ("queued", "processing"):
        raise ApiError(409, "already_processing", "This claim is already being processed.")
    if claim is None:
        claim = Claim(claim_id=claim_id, user_id=user.id)
        db.add(claim)
    claim.status = "processing"
    claim.error = None
    db.commit()
    db.refresh(claim)
    return claim


def _store_documents(db: Session, claim: Claim, user: User, blobs: list) -> None:
    saved = []
    try:
        for b in blobs:
            info = save_pdf(b["data"], user.id)     # stored_name, storage_path, file_size, sha256
            saved.append(info)
            db.add(ClaimDocument(
                claim_pk=claim.id,
                filename=b["filename"],
                content_type="application/pdf",
                page_count=b["page_count"],
                **info,
            ))
        db.commit()
    except Exception:
        db.rollback()
        for info in saved:
            delete_file(info["storage_path"])        # don't leave orphan files behind
        claim.status, claim.error = "failed", "Could not store uploaded files."
        db.commit()
        raise


# ------------------------------------------------------------------ routes
@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/process-claim", status_code=202)
async def process_claim_multi(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    claim_id: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    claim_id = claim_id or f"CLAIM-{uuid.uuid4().hex[:8].upper()}"
    pages, blobs = await _read_pages(files)
    claim = _get_or_create_claim(db, claim_id, current_user)
    _store_documents(db, claim, current_user, blobs)
    background_tasks.add_task(process_claim_job, claim.id)
    return {
        "claim_id"   : claim_id,
        "status"     : "processing",
        "timestamp"  : datetime.now(timezone.utc).isoformat(),
        "files"      : [f.filename for f in files],
        "total_pages": len(pages),
        "status_url" : f"/api/claims/{claim_id}/status",
    }


@app.post("/api/process", status_code=202)
async def process_claim(
    background_tasks: BackgroundTasks,
    claim_id: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    pages, blobs = await _read_pages([file])
    claim = _get_or_create_claim(db, claim_id, current_user)
    _store_documents(db, claim, current_user, blobs)
    background_tasks.add_task(process_claim_job, claim.id)
    return {
        "claim_id"   : claim_id,
        "status"     : "processing",
        "timestamp"  : datetime.now(timezone.utc).isoformat(),
        "total_pages": len(pages),
        "status_url" : f"/api/claims/{claim_id}/status",
    }