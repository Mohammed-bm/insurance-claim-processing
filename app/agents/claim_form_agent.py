import ollama
import json
import re

MODEL = "mistral:7b-instruct"

# The fields this agent returns. Add or remove names here; the prompt and cleanup follow automatically.
FIELDS = [
    "claim_id",
    "claim_date",
    "policy_number",
    "member_id",
    "patient_name",
    "date_of_birth",
    "hospital_name",
    "admission_date",
    "discharge_date",
    "diagnosis",
    "claimed_amount",
]
NUMBER_FIELDS = {"claimed_amount"}

# Used only when the model does not return the total: looks for the printed label in the page text.
CLAIMED_TOTAL_RE = re.compile(
    r"TOTAL\s+CLAIMED(?:\s+AMOUNT)?\D{0,20}([\d,]+(?:\.\d+)?)", re.IGNORECASE
)


def to_number(v):
    """'INR 80,512.00' -> 80512.0 ; None or garbage -> None (never crashes)."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[^\d.\-]", "", str(v).replace(",", ""))
    try:
        return float(s) if s not in ("", "-", ".") else None
    except ValueError:
        return None


def _empty() -> dict:
    return {f: None for f in FIELDS}


def _clean(value):
    """Turn '', 'null', 'N/A' etc. into a stripped string or None."""
    if value is None:
        return None
    text = str(value).strip()
    return None if text.lower() in ("", "null", "none", "n/a", "na", "-") else text


def extract_claim_form(page_text: str) -> dict:
    """Extract details from a health insurance claim form."""

    if not page_text or not page_text.strip():
        return _empty()

    keys = ", ".join(f'"{f}"' for f in FIELDS)
    prompt = f"""
Extract the details from this health insurance claim form.

RULES:
- Return ONLY a JSON object with exactly these keys: {keys}
- Copy every value EXACTLY as printed (names, numbers, dates)
- patient_name = the patient / insured person, NOT the doctor
- claimed_amount = the overall TOTAL claimed amount as a plain number (no currency symbol, no commas).
  If the form lists separate hospital and pharmacy amounts, use the final TOTAL line, not one of the parts.
- admission_date and discharge_date = the hospital stay dates
- If a value is not on the document, use null. Do NOT guess.

Document:
{page_text}
"""

    response = ollama.chat(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        options={"temperature": 0},
        format="json",
    )

    output = response["message"]["content"].strip()
    output = re.sub(r"```(?:json)?", "", output).replace("```", "").strip()

    try:
        data = json.loads(output)
    except json.JSONDecodeError:
        print("  Claim form agent: JSON parsing failed.")
        data = {}

    if not isinstance(data, dict):
        data = {}

    result = {}
    for f in FIELDS:
        result[f] = to_number(data.get(f)) if f in NUMBER_FIELDS else _clean(data.get(f))

    if result["claimed_amount"] is None:
        match = CLAIMED_TOTAL_RE.search(page_text)
        if match:
            result["claimed_amount"] = to_number(match.group(1))
            print(f"  Claim form agent: total found with regex: {result['claimed_amount']}")

    return result