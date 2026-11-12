"""Cross-document validation (pure Python, no LLM, no extra packages).

validate_claim(...) returns:
    {"missing_documents": [...], "discrepancies": [{type, severity, message, details}, ...]}

Every check is skipped when the data it needs is missing, so it works with your current agents
and automatically gets stricter as you add fields (patient_name on bill/discharge, claim form...).

Run the demo:   python -m app.validation.validator
"""
import json
import os
import re
import sys
from datetime import date, datetime
from difflib import SequenceMatcher
from typing import Dict, List, Optional

# ======================= RULES (edit here, no logic below needs to change) =======================
AMOUNT_TOLERANCE = float(os.getenv("VALIDATION_AMOUNT_TOLERANCE", "1.0"))   # INR, override in .env

# segregator label -> document name. A claim must contain all of these.
REQUIRED_DOCS = {
    "claim_forms": "claim_form",
    "identity_document": "id_card",
    "itemized_bill": "bill",
    "discharge_summary": "discharge_summary",
}

# optional documents: not required, but if one is present its extraction must have succeeded
OPTIONAL_DOCS = {"pharmacy_bill": "pharmacy_bill"}

# fields that must be extracted for a document to count as complete
MUST_HAVE = {
    "id_card": ("patient_name", "policy_number"),
    "discharge_summary": ("admission_date", "discharge_date"),
    "bill": ("declared_total",),
    "claim_form": ("claimed_amount",),
}
NAME_SIMILARITY = 0.88      # how close two name words must be to count as the same
TITLES = {"mr", "mrs", "ms", "miss", "dr", "shri", "smt", "sri", "kumari", "master"}
DATE_FORMATS = ("%d-%b-%Y", "%d-%B-%Y", "%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d",
                "%d %b %Y", "%d %B %Y", "%d-%b-%y", "%d.%m.%Y")
# =================================================================================================


# ------------------------------------------------------------------ helpers
def parse_date(v) -> Optional[date]:
    if not v:
        return None
    s = str(v).strip()
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _name_tokens(name: str) -> List[str]:
    toks = re.findall(r"[a-z]+", name.lower())
    return [t for t in toks if t not in TITLES and len(t) > 1]   # drop titles and initials


def names_match(a: str, b: str) -> bool:
    ta, tb = _name_tokens(a), _name_tokens(b)
    if not ta or not tb:
        return True
    short, long_ = (ta, tb) if len(ta) <= len(tb) else (tb, ta)
    return all(any(SequenceMatcher(None, x, y).ratio() >= NAME_SIMILARITY for y in long_) for x in short)


def _norm_id(v: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", str(v).upper())


def _disc(type_: str, severity: str, message: str, **details) -> dict:
    return {"type": type_, "severity": severity, "message": message, "details": details}


def _collect(docs: Dict[str, Optional[dict]], field: str):
    """[(doc_name, value)] for every present document that has a value for `field`."""
    return [(name, str(d[field])) for name, d in docs.items() if d and d.get(field)]


# ------------------------------------------------------------------ checks
def _check_completeness(docs) -> List[dict]:
    out = []
    for name, fields in MUST_HAVE.items():
        d = docs.get(name)
        if d is None:               # agent not run / not available yet -> nothing to judge
            continue
        missing = [f for f in fields if d.get(f) in (None, "")]
        if missing:
            out.append(_disc("incomplete_extraction", "medium",
                             f"{name} is missing key fields: {', '.join(missing)}.",
                             document=name, missing_fields=missing))
    return out


def _check_names(docs) -> List[dict]:
    sources = _collect(docs, "patient_name")          # id_card is first in `docs`
    if len(sources) < 2:
        return []
    ref_doc, ref_name = sources[0]
    return [_disc("name_mismatch", "high",
                  f"Patient name on {n_doc} ('{n}') does not match {ref_doc} ('{ref_name}').",
                  reference={ref_doc: ref_name}, found={n_doc: n})
            for n_doc, n in sources[1:] if not names_match(ref_name, n)]


def _check_dates(docs) -> List[dict]:
    out = []
    for field in ("admission_date", "discharge_date"):
        raw = _collect(docs, field)
        parsed = {d: parse_date(v) for d, v in raw}
        if len({x for x in parsed.values() if x}) > 1:
            out.append(_disc("date_mismatch", "high",
                             f"{field.replace('_', ' ').capitalize()} differs across documents: "
                             + ", ".join(f"{d}={v}" for d, v in raw) + ".",
                             field=field, values=dict(raw)))
    adm = next((parse_date(v) for _, v in _collect(docs, "admission_date") if parse_date(v)), None)
    dis = next((parse_date(v) for _, v in _collect(docs, "discharge_date") if parse_date(v)), None)
    if adm and dis and dis < adm:
        out.append(_disc("date_order", "high", "Discharge date is before admission date.",
                         admission=adm.isoformat(), discharge=dis.isoformat()))
    return out


def _check_policy(docs) -> List[dict]:
    out = []
    raw = _collect(docs, "policy_number")
    if len({_norm_id(v) for _, v in raw}) > 1:
        out.append(_disc("policy_mismatch", "high",
                         "Policy number differs across documents: "
                         + ", ".join(f"{d}={v}" for d, v in raw) + ".", values=dict(raw)))

    adm = next((parse_date(v) for _, v in _collect(docs, "admission_date") if parse_date(v)), None)
    card = docs.get("id_card") or {}
    vfrom, vto = parse_date(card.get("valid_from")), parse_date(card.get("valid_to"))
    if adm and ((vto and adm > vto) or (vfrom and adm < vfrom)):
        out.append(_disc("policy_not_active", "critical",
                         f"Admission date {adm.isoformat()} is outside the policy validity "
                         f"({card.get('valid_from')} to {card.get('valid_to')}).",
                         admission=adm.isoformat()))
    return out


def _check_amounts(docs) -> List[dict]:
    out = []
    for name in ("bill", "pharmacy_bill"):
        d = docs.get(name)
        if d and d.get("declared_total") is not None and d.get("items"):
            declared, calc = d["declared_total"], d.get("calculated_total") or 0
            if abs(declared - calc) > AMOUNT_TOLERANCE:
                out.append(_disc("bill_total_mismatch", "high",
                                 f"{name} total {declared:,.2f} does not equal the sum of its "
                                 f"line items {calc:,.2f}.",
                                 document=name, declared_total=declared, calculated_total=calc))

    claim = docs.get("claim_form") or {}
    claimed = claim.get("claimed_amount")
    totals = [d.get("declared_total") if d.get("declared_total") is not None else d.get("calculated_total")
              for n in ("bill", "pharmacy_bill") if (d := docs.get(n))]
    totals = [t for t in totals if t is not None]
    if claimed is not None and totals:
        expected = round(sum(totals), 2)
        if abs(claimed - expected) > AMOUNT_TOLERANCE:
            out.append(_disc("claimed_amount_mismatch", "high",
                             f"Claimed amount {claimed:,.2f} does not match bills total {expected:,.2f} "
                             f"(difference {abs(claimed - expected):,.2f}).",
                             claimed=claimed, bills_total=expected))
    return out


# ------------------------------------------------------------------ entry point
def validate_claim(page_classification: Dict[str, str],
                   identity: Optional[dict] = None,
                   discharge: Optional[dict] = None,
                   bill: Optional[dict] = None,
                   claim_form: Optional[dict] = None,
                   pharmacy: Optional[dict] = None) -> dict:
    present = set(page_classification.values())
    missing = [name for label, name in REQUIRED_DOCS.items() if label not in present]

    # id_card first so it becomes the reference for name/policy comparisons
    docs = {"id_card": identity, "claim_form": claim_form, "bill": bill,
            "discharge_summary": discharge, "pharmacy_bill": pharmacy}

    # a document that was found (its pages exist) but whose data is None means its agent failed
    failed = [_disc("extraction_failed", "medium",
                    f"{name} was found but its data could not be extracted.", document=name)
              for label, name in {**REQUIRED_DOCS, **OPTIONAL_DOCS}.items()
              if label in present and docs.get(name) is None]

    discrepancies = (failed + _check_completeness(docs) + _check_names(docs) + _check_dates(docs)
                     + _check_policy(docs) + _check_amounts(docs))
    return {"missing_documents": missing, "discrepancies": discrepancies}


# ------------------------------------------------------------------ use with the pipeline output
def validate_response(resp: dict) -> dict:
    """Validate directly from the dict your API builds (keys as in your current response).
    Optional keys 'claim_form' and 'pharmacy_bill' are used when present (after step 7)."""
    return validate_claim(
        page_classification=resp.get("page_classification") or {},
        identity=resp.get("identity_information"),
        discharge=resp.get("discharge_summary"),
        bill=resp.get("itemized_bill"),
        claim_form=resp.get("claim_form"),
        pharmacy=resp.get("pharmacy_bill"),
    )


if __name__ == "__main__":
    # python -m app.validation.validator response.json   (a response you saved from Postman)
    if len(sys.argv) != 2:
        sys.exit("usage: python -m app.validation.validator <saved_response.json>")
    with open(sys.argv[1], encoding="utf-8") as f:
        print(json.dumps(validate_response(json.load(f)), indent=2))