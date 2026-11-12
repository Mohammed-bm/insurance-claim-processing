import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, fetchFileBlob } from "../api";
import type { ClaimDetail, DocumentInfo } from "../types";

function JsonBlock({ title, data }: { title: string; data: unknown }) {
  return (
    <details open style={{ margin: "12px 0" }}>
      <summary><b>{title}</b></summary>
      <pre style={{ background: "#f5f5f5", padding: 12, overflow: "auto", maxHeight: 400 }}>
        {JSON.stringify(data ?? null, null, 2)}
      </pre>
    </details>
  );
}

export default function ClaimDetails() {
  const { claimId = "" } = useParams();
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [docs, setDocs] = useState<DocumentInfo[]>([]);
  const [error, setError] = useState("");
  const id = encodeURIComponent(claimId);

  useEffect(() => {
    api<ClaimDetail>(`/api/claims/${id}`).then(setClaim).catch(e => setError(e.message));
    api<DocumentInfo[]>(`/api/claims/${id}/documents`).then(setDocs).catch(() => {});
  }, [id]);

  async function openPdf(d: DocumentInfo) {
    const url = URL.createObjectURL(await fetchFileBlob(`/api/documents/${d.id}/download?inline=true`));
    window.open(url, "_blank");
  }

  if (error) return <p style={{ color: "crimson" }}>{error}</p>;
  if (!claim) return <p>Loading…</p>;
  const r = claim.result;

  return (
    <>
      <h2>{claim.claim_id}</h2>
      <p>Status: <b>{claim.status}</b>{r?.decision && <> · Decision: <b>{r.decision}</b></>}
         {r?.calculated_total != null && <> · Total: <b>{r.calculated_total}</b></>}</p>

      <h3>Documents</h3>
      <ul>{docs.map(d => (
        <li key={d.id}>{d.filename} ({d.page_count ?? "?"} pages) <button onClick={() => openPdf(d)}>View</button></li>
      ))}</ul>

      <h3>Extracted data</h3>
      {r ? (<>
        <JsonBlock title="Identity details" data={r.identity_details} />
        <JsonBlock title="Discharge summary" data={r.discharge_summary} />
        <JsonBlock title="Itemized bill" data={r.itemized_bill} />
        <JsonBlock title="Full result (raw)" data={r} />
      </>) : <p>No result yet.</p>}
    </>
  );
}