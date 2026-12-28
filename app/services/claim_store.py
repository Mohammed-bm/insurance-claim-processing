from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.db.models import Claim, ClaimResult

SECTIONS = ("identity_details", "discharge_summary", "itemized_bill")


def save_result(db: Session, claim: Claim, output: dict) -> None:
    classification = output.get("page_classification")
    for doc in claim.documents:
        doc.page_classification = classification

    bill = output.get("itemized_bill")
    result = claim.result or ClaimResult(claim_pk=claim.id)
    result.identity_details = output.get("identity_details")
    result.discharge_summary = output.get("discharge_summary")
    result.itemized_bill = bill
    result.calculated_total = bill.get("calculated_total") if isinstance(bill, dict) else None
    result.validation = output.get("validation")
    result.decision = output.get("decision")

    # Partial failure: the pipeline ran, but one or more sections came back empty
    missing = [k for k in SECTIONS if not output.get(k)]
    result.error = f"No data extracted for: {', '.join(missing)}" if missing else None

    claim.status = "partial" if missing else "completed"
    claim.error = result.error
    claim.finished_at = datetime.now(timezone.utc)
    db.add(result)
    db.commit()