import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { post } from "../api";

const MAX_MB = 20;   // matches MAX_FILE_MB in main.py

export default function Upload() {
  const navigate = useNavigate();
  const [claimId, setClaimId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) return setError(`File is larger than ${MAX_MB} MB`);
    setBusy(true); setError("");
    try {
      const form = new FormData();
      form.append("claim_id", claimId.trim());
      form.append("file", file);
      await post("/api/process", form);
      navigate(`/claims/${encodeURIComponent(claimId.trim())}`);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 12, maxWidth: 480 }}>
      <h2>Upload claim PDF</h2>
      <input placeholder="Claim ID, e.g. CLAIM123" value={claimId} onChange={e => setClaimId(e.target.value)} required />
      <input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} required />
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      <button disabled={busy || !file}>{busy ? "Processing… this can take a minute" : "Upload and process"}</button>
    </form>
  );
}