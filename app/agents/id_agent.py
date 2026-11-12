import ollama
import json
import re

MODEL = "mistral:7b-instruct"

# The fields this agent returns. Add or remove names here; the prompt and cleanup follow automatically.
FIELDS = [
    "patient_name",
    "date_of_birth",
    "policy_number",
    "member_id",
    "insurer",
    "valid_from",
    "valid_to",
]


def _empty() -> dict:
    return {f: None for f in FIELDS}


def _clean(value):
    """Turn '', 'null', 'N/A', numbers etc. into a stripped string or None."""
    if value is None:
        return None
    text = str(value).strip()
    return None if text.lower() in ("", "null", "none", "n/a", "na", "-") else text


def extract_identity(page_text: str) -> dict:
    """Extract member / policy details from an insurance ID card or identity document."""

    if not page_text or not page_text.strip():
        return _empty()

    keys = ", ".join(f'"{f}"' for f in FIELDS)
    prompt = f"""
Extract the details from this insurance member ID card / identity document.

RULES:
- Return ONLY a JSON object with exactly these keys: {keys}
- Copy every value EXACTLY as printed (names, numbers, dates)
- patient_name = the member / cardholder name
- valid_from and valid_to = the policy validity dates printed on the card
- insurer = the insurance company name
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
        print("  ID agent: JSON parsing failed.")
        return _empty()

    if not isinstance(data, dict):
        return _empty()

    return {f: _clean(data.get(f)) for f in FIELDS}