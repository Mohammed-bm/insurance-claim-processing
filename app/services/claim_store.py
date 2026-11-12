from sqlalchemy.orm import Session

from app.db.models import Claim, ClaimDocument, ClaimResult


def save_result(db: Session, claim: Claim, output: dict,
                filenames: list[str], page_count: int) -> None:
    classification = output.get("page_classification")

    for doc in claim.documents:
            doc.page_classification = classification

    # One result per claim: update it if the claim is re-processed
    result = claim.result or ClaimResult(claim_pk=claim.id)
    result.identity_details = output.get("identity_details")
    result.discharge_summary = output.get("discharge_summary")
    result.itemized_bill = output.get("itemized_bill")
    result.calculated_total = (output.get("itemized_bill") or {}).get("calculated_total")
    result.validation = output.get("validation")
    result.decision = output.get("decision")
    db.add(result)

    claim.status = "completed"
    db.commit()