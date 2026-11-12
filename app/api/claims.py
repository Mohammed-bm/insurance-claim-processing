from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.models import Claim, User
from app.db.session import get_db

router = APIRouter(prefix="/api/claims", tags=["claims"])


def get_owned_claim(claim_id: str, db: Session, user: User) -> Claim:
    claim = db.scalar(
        select(Claim).where(Claim.claim_id == claim_id, Claim.user_id == user.id)
    )
    if claim is None:
        raise HTTPException(404, "Claim not found")
    return claim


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