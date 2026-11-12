"""Turns the validator result into a final claim decision.

    decide(validation) -> {"status": "approved" | "rejected" | "manual_review", "reason": "..."}

Test with a saved API response:
    python -m app.validation.decision response.json
"""
import json
import sys

# ======================= RULES (edit here, no logic below needs to change) =======================
# severity -> outcome.  Order of priority: reject > manual_review > approve
REJECT_SEVERITIES = {"critical"}          # e.g. policy not active on admission date
IGNORE_SEVERITIES = {"low"}               # informational only, never blocks approval
# any other severity (high, medium, unknown) -> manual_review

MAX_REASONS_LISTED = 3                    # how many issues to spell out in the reason text

REASON_APPROVED = "All required documents are present and consistent."
REASON_REJECTED = "Claim rejected: {issues}"
REASON_REVIEW = "Manual review required - {issues}"
# =================================================================================================


def _issues_text(missing: list, blocking: list) -> str:
    parts = []
    if missing:
        parts.append("missing documents: " + ", ".join(missing))
    parts += [d["message"] for d in blocking[:MAX_REASONS_LISTED]]
    if len(blocking) > MAX_REASONS_LISTED:
        parts.append(f"and {len(blocking) - MAX_REASONS_LISTED} more issue(s)")
    return "; ".join(parts)


def decide(validation: dict) -> dict:
    missing = validation.get("missing_documents") or []
    discs = validation.get("discrepancies") or []

    critical = [d for d in discs if d.get("severity") in REJECT_SEVERITIES]
    blocking = [d for d in discs if d.get("severity") not in IGNORE_SEVERITIES]

    if critical:
        return {"status": "rejected",
                "reason": REASON_REJECTED.format(issues=_issues_text([], critical))}
    if missing or blocking:
        return {"status": "manual_review",
                "reason": REASON_REVIEW.format(issues=_issues_text(missing, blocking))}
    return {"status": "approved", "reason": REASON_APPROVED}


if __name__ == "__main__":
    from app.validation.validator import validate_response

    if len(sys.argv) != 2:
        sys.exit("usage: python -m app.validation.decision <saved_response.json>")
    with open(sys.argv[1], encoding="utf-8") as f:
        validation = validate_response(json.load(f))
    print(json.dumps({"validation": validation, "claim_decision": decide(validation)}, indent=2))