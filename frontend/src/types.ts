export interface User { id: number; email: string; full_name: string | null; created_at: string }
export interface ClaimSummary { claim_id: string; status: string; created_at: string }
export interface ClaimDetail {
  claim_id: string;
  status: string;
  result: null | {
    identity_details: unknown;
    discharge_summary: unknown;
    itemized_bill: unknown;
    calculated_total: number | string | null;
    decision: string | null;
  };
}
export interface DocumentInfo {
  id: number; filename: string; file_size: number | null;
  page_count: number | null; uploaded_at: string;
}