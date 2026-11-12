import ollama
import json
import re
from typing import List, Dict
import re

MODEL = "mistral:7b-instruct"

DOCUMENT_TYPES = [
    "claim_forms",
    "cheque_or_bank_details",
    "identity_document",
    "itemized_bill",
    "pharmacy_bill",
    "discharge_summary",
    "prescription",
    "investigation_report",
    "cash_receipt",
    "other"
]

BATCH_SIZE = 3

# (regex on UPPERCASE text, weight). Pharmacy bills stay under itemized_bill for now.
RULES = {
    "claim_forms": [(r"CLAIM FORM", 4), (r"DATE OF CLAIM", 3), (r"CLAIM ID", 2),
                    (r"DECLARATION", 2), (r"SIGNATURE OF INSURED", 2), (r"TOTAL CLAIMED", 3)],
    "identity_document": [(r"ID CARD", 4), (r"MEMBER ID", 2), (r"MEMBER NAME", 2),
                          (r"VALID (FROM|TO)", 1), (r"AADHAA?R", 4), (r"\bPASSPORT\b", 3),
                          (r"DRIVING LICEN[CS]E", 3)],
    "itemized_bill": [(r"IN-?PATIENT BILL", 5), (r"FINAL BILL", 4), (r"ITEMI[SZ]ED", 3),
                      (r"TOTAL PAYABLE", 3), (r"ROOM CHARGES", 2), (r"\bBILL NO", 1)],
    "pharmacy_bill": [(r"PHARMACY", 3), (r"PHARMACY (INVOICE|BILL)", 5), (r"GRAND TOTAL", 2),
                      (r"\bQTY\b", 1), (r"MEDICINE", 1)],
    "discharge_summary": [(r"DISCHARGE SUMMARY", 6), (r"FINAL DIAGNOSIS", 2), (r"HOSPITAL COURSE", 2),
                          (r"CONDITION AT DISCHARGE", 2), (r"DISCHARGE MEDICATION", 2)],
    "cheque_or_bank_details": [(r"\bIFSC\b", 3), (r"ACCOUNT (NUMBER|NO)", 3),
                               (r"\bCHEQUE\b", 3), (r"\bSWIFT\b", 2)],
    "investigation_report": [(r"REFERENCE RANGE", 4),
                             (r"PATHOLOGY|RADIOLOGY|LABORATORY REPORT", 3)],
}


def rule_classify(text: str):
    """Return a label if the keywords clearly decide, else None (-> ask the LLM)."""
    up = text.upper()
    scores = {lab: sum(w for pat, w in pats if re.search(pat, up)) for lab, pats in RULES.items()}
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    (best, s1), (_, s2) = ranked[0], ranked[1]
    return best if (s1 >= 4 and s1 - s2 >= 2) else None

def is_bank_document(text: str) -> bool:
    """Quick pre-check for bank documents (no LLM needed)"""
    bank_keywords = [
        "CHEQUE", "CH-", "ACCOUNT NUMBER", "BANK NAME",
        "IFSC", "SWIFT", "ROUTING NUMBER", "BANK DETAILS",
        "Global Trust Bank", "Savings Account"
    ]
    
    text_upper = text.upper()
    matches = sum(1 for keyword in bank_keywords if keyword.upper() in text_upper)
    
    # If multiple bank keywords found, it's likely a bank document
    return matches >= 2

def classify_batch(batch: List[Dict], batch_start: int) -> Dict[str, str]:

    pages_block = ""
    actual_pages = []
    for i, page in enumerate(batch):
        absolute_num = batch_start + i
        actual_pages.append(absolute_num)
        # Show ONLY absolute page numbers - no confusing relative numbers
        pages_block += f"\n--- PAGE {absolute_num} ---\n{page['text'][:600]}\n"

    prompt = f"""You are a medical document classifier.

The page numbers shown below (PAGE {batch_start}, PAGE {batch_start+1}, etc.) are the ACTUAL page numbers in the document.
This batch contains pages: {[batch_start + i for i in range(len(batch))]}

Classify each page into exactly one label.

LABELS:
claim_forms            → insurance claim forms, patient registration, consent forms,
                         appointment letters, referral letters, insurance verification,
                         medical history questionnaires, authorization forms

cheque_or_bank_details → financial documents containing:
                         - Bank name (any bank name)
                         - Account number (typically 10-18 digits)
                         - Routing/IFSC code (alphanumeric code)
                         - SWIFT code (8 or 11 characters)
                         - Cheque number
                         Look for keywords: "BANK", "ACCOUNT", "CHEQUE", "IFSC", "SWIFT", "ROUTING NUMBER"

identity_document      → government ID card, Aadhaar, PAN, passport, driving licence
                         — must have ID number + date of birth

itemized_bill          → HOSPITAL bill (room, surgeon, OT, investigation charges)
                         — has list of services with individual prices and a TOTAL or SUBTOTAL
                         — look for words: BILL, ITEMIZED CHARGES, SUBTOTAL, TOTAL DUE, TOTAL PAYABLE

pharmacy_bill          → PHARMACY / medical store invoice
                         — has a list of medicines with Qty, Rate and Amount and a GRAND TOTAL

discharge_summary      → hospital discharge summary
                         — has Admission Date + Discharge Date + Diagnosis + Doctor name

prescription           → doctor prescription with Rx symbol
                         — has medication names with dosage and duration instructions

investigation_report   → lab report, blood test results, pathology report, radiology report
                         — has test names with RESULT and REFERENCE RANGE columns
                         — look for: CBC, metabolic panel, lipid panel, thyroid, blood count

cash_receipt           → simple payment receipt
                         — has Receipt Number + total AMOUNT PAID

other                  → anything that does not clearly match any category above

DECISION RULES — apply in this order:
1. Has test results with reference ranges → investigation_report
2. Has ID number + date of birth on an ID card → identity_document
3. Has bank account or cheque number → cheque_or_bank_details
4. Has ITEMIZED CHARGES or SUBTOTAL or TOTAL DUE with line items → itemized_bill
4b. Has medicines with Qty and Rate and a GRAND TOTAL → pharmacy_bill
5. Has Rx + medication dosage + duration → prescription
6. Has Admission Date + Discharge Date → discharge_summary
7. Has Receipt Number + Amount Paid for MEDICAL services → cash_receipt
8. Insurance claim form, registration, consent or authorization form → claim_forms
9. Receipts or documents NOT related to medical care or insurance (restaurant, shop, travel) → other
10. Anything still unclear → other

Return ONLY a JSON object mapping page number to label.
No explanation. No markdown. No code blocks.

Example: {{"1": "claim_forms", "2": "identity_document", "3": "itemized_bill"}}

Pages:
{pages_block}
"""

    response = ollama.chat(
        model=MODEL,
        messages=[{"role": "user", "content": prompt}],
        options={"temperature": 0}
    )

    raw = response["message"]["content"].strip()
    raw = re.sub(r"```(?:json)?", "", raw).strip()
    raw = raw.replace("```", "").strip()

    print(f"  Batch raw output: {raw}")

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {str(batch_start + i): "other" for i, p in enumerate(batch)}  # ✅ Correct name

def segregate_pages(pages: List[Dict]) -> tuple:
    # Return both grouped texts AND page mapping
    normalized = []
    for idx, page in enumerate(pages):
        actual_page_num = idx + 1
        text = page["text"] if isinstance(page, dict) else page
        normalized.append({
            "page_number": actual_page_num,
            "text": text
        })
    
    # Classify
    all_labels = {}
    for page in normalized:
        label = rule_classify(page["text"])
        if label:
            print(f"  Page {page['page_number']}: {label} (rule)")
            all_labels[str(page["page_number"])] = label
        else:
            print(f"  Page {page['page_number']}: ambiguous -> asking LLM")
            all_labels.update(classify_batch([page], page["page_number"]))
    
    # Group by type AND track page numbers
    grouped = {doc_type: [] for doc_type in DOCUMENT_TYPES}
    page_mapping = {}  # ← NEW: Store page number -> document type
    
    for page in normalized:
        page_num = str(page["page_number"])
        label = all_labels.get(page_num, "other")
        if label not in grouped:      # LLM invented a label (e.g. "claim_form")
            label = "other"
        grouped[label].append(page["text"])
        page_mapping[page_num] = label
    
    return grouped, page_mapping  # ← Return both

    print("\n🔍 [SEGREGATOR NODE] Starting page classification...")
    
    pages = state.get("pages", [])
    
    # Get both grouped texts AND page mapping
    categorized, page_mapping = segregate_pages(pages)  # ← Now gets two things!
    
    # Extract the three core types
    identity_pages = categorized.get("identity_document", [])
    discharge_pages = categorized.get("discharge_summary", [])
    bill_pages = categorized.get("itemized_bill", [])
    
    # Store other document types
    additional_docs = {}
    for doc_type in ["prescription", "investigation_report", "cash_receipt", 
                     "claim_forms", "cheque_or_bank_details"]:
        if categorized.get(doc_type):
            additional_docs[doc_type] = categorized[doc_type]
    
    # Use the page_mapping instead of trying to match text!
    page_classification = page_mapping  # ← DIRECT mapping, no matching needed!
    
    # ... rest of your code ...
    
    return {
        "identity_pages": identity_pages,
        "discharge_pages": discharge_pages,
        "bill_pages": bill_pages,
        "additional_documents": additional_docs,
        "page_classification": page_classification,  # ← Now correct!
        "total_pages": len(pages),
        "warnings": warnings
    } 