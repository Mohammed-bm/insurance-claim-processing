// src/pages/History.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { ClaimSummary } from "../types";

export default function History() {
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ClaimSummary[]>("/api/claims").then(setClaims).catch(e => setError(e.message));
  }, []);

  if (error) return <p style={{ color: "crimson" }}>{error}</p>;
  if (!claims) return <p>Loading…</p>;
  if (!claims.length) return <p>No claims yet. <Link to="/upload">Upload one</Link>.</p>;

  return (
    <>
      <h2>Claim history</h2>
      <table width="100%">
        <thead><tr><th align="left">Claim</th><th align="left">Status</th><th align="left">Created</th></tr></thead>
        <tbody>
          {claims.map(c => (
            <tr key={c.claim_id}>
              <td><Link to={`/claims/${encodeURIComponent(c.claim_id)}`}>{c.claim_id}</Link></td>
              <td>{c.status}</td>
              <td>{new Date(c.created_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}