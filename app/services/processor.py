import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select

from app.db.models import Claim
from app.db.session import SessionLocal
from app.services.claim_store import save_result
from app.services.file_storage import get_path
from app.services.pdf_loader import extract_pages
from app.services.pipeline import ApiError, run_pipeline

log = logging.getLogger("claims")

# One claim at a time. Local Ollama is the bottleneck, so parallel runs just slow each other.
_slot = asyncio.Semaphore(1)


def _now():
    return datetime.now(timezone.utc)


def _load_pages(paths: list[str]) -> list:
    pages = []
    for p in paths:
        pages.extend(extract_pages(get_path(p).read_bytes()))
    return pages


def _fail(db, claim_pk: int, message: str) -> None:
    db.rollback()
    claim = db.get(Claim, claim_pk)
    if claim:
        claim.status = "failed"
        claim.error = message[:500]
        claim.finished_at = _now()
        db.commit()
    log.warning("Job failed: claim_pk=%s %s", claim_pk, message[:200])


async def process_claim_job(claim_pk: int) -> None:
    async with _slot:                      # later jobs stay "queued" until their turn
        db = SessionLocal()
        try:
            claim = db.get(Claim, claim_pk)
            if claim is None:
                return
            claim_id = claim.claim_id
            paths = [d.storage_path for d in claim.documents if d.storage_path]
            claim.status, claim.error = "processing", None
            claim.started_at, claim.finished_at = _now(), None
            db.commit()
            log.info("Job start: claim=%s documents=%d", claim_id, len(paths))

            try:
                pages = await asyncio.to_thread(_load_pages, paths)
                output = await run_pipeline(claim_id, pages)
                save_result(db, claim, output)
                log.info("Job done: claim=%s status=%s", claim_id, claim.status)
            except ApiError as e:
                _fail(db, claim_pk, f"{e.code}: {e.message}")
            except Exception as e:
                log.exception("Job crashed for %s", claim_id)
                _fail(db, claim_pk, f"processing_failed: {e}")
        finally:
            db.close()


def recover_interrupted_jobs() -> None:
    """Run at startup: jobs in flight when the server stopped can't finish."""
    db = SessionLocal()
    try:
        for c in db.scalars(select(Claim).where(Claim.status == "processing")):
            c.status = "failed"
            c.error = "Server restarted while this claim was waiting or processing. Use retry."
            c.finished_at = _now()
        db.commit()
    finally:
        db.close()