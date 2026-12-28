from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.models import Claim, User
from app.db.session import get_db

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException   # add BackgroundTasks
from app.services.processor import process_claim_job

router = APIRouter(prefix="/api/claims", tags=["claims"])


def get_owned_claim(claim_id: str, db: Session, user: User) -> Claim:
    claim = db.scalar(
        select(Claim).where(Claim.claim_id == claim_id, Claim.user_id == user.id)
    )
    if claim is None:
        raise HTTPException(404, "Claim not found")
    return claim

@router.get("/{claim_id}/status")
def claim_status(claim_id: str, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    claim = get_owned_claim(claim_id, db, user)
    return {
        "claim_id": claim.claim_id,
        "status": claim.status,            # queued | processing | completed | partial | failed
        "error": claim.error,
        "created_at": claim.created_at,
        "started_at": claim.started_at,
        "finished_at": claim.finished_at,
        "has_result": claim.result is not None,
    }

@router.post("/{claim_id}/retry", status_code=202)
def retry_claim(claim_id: str, background_tasks: BackgroundTasks,
                db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    claim = get_owned_claim(claim_id, db, user)
    if claim.status in ("queued", "processing"):
        raise HTTPException(409, "Claim is already being processed")
    if not claim.documents:
        raise HTTPException(409, "This claim has no stored documents")
    claim.status, claim.error = "queued", None
    db.commit()
    background_tasks.add_task(process_claim_job, claim.id)
    return {"claim_id": claim.claim_id, "status": "queued"}

@router.get("")
def list_my_claims(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    claims = db.scalars(
        select(Claim).where(Claim.user_id == user.id).order_by(Claim.created_at.desc())
    ).all()
    return [{"claim_id": c.claim_id, "status": c.status, "created_at": c.created_at} for c in claims]


@router.get("/{claim_id}")
def get_claim(claim_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    claim = get_owned_claim(claim_id, db, user)
    result = claim.result
    return {
        "claim_id": claim.claim_id,
        "status": claim.status,
        "result": None if result is None else {
            "identity_details": result.identity_details,
            "discharge_summary": result.discharge_summary,
            "itemized_bill": result.itemized_bill,
            "calculated_total": result.calculated_total,
            "decision": result.decision,
        },
    }