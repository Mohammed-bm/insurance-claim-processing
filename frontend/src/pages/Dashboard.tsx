import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import type { ClaimSummary } from "../types";

export default function Dashboard() {
  const { user } = useAuth();
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ClaimSummary[]>("/api/claims").then(setClaims).catch(e => setError(e.message));
  }, []);

  if (error) return <p style={{ color: "crimson" }}>{error}</p>;
  if (!claims) return <p>Loading…</p>;

  const counts: Record<string, number> = {};
  for (const c of claims) counts[c.status] = (counts[c.status] ?? 0) + 1;

  return (
    <>
      <h2>Welcome, {user?.full_name || user?.email}</h2>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "16px 0" }}>
        <div style={{ border: "1px solid #ddd", padding: 16, minWidth: 120 }}>
          <div style={{ fontSize: 28 }}>{claims.length}</div>
          <div>Total claims</div>
        </div>
        {Object.entries(counts).map(([status, n]) => (
          <div key={status} style={{ border: "1px solid #ddd", padding: 16, minWidth: 120 }}>
            <div style={{ fontSize: 28 }}>{n}</div>
            <div>{status}</div>
          </div>
        ))}
      </div>

      <p><Link to="/upload">Upload a new claim</Link></p>

      <h3>Recent claims</h3>
      {claims.length === 0 ? (
        <p>No claims yet.</p>
      ) : (
        <ul>
          {claims.slice(0, 5).map(c => (
            <li key={c.claim_id}>
              <Link to={`/claims/${encodeURIComponent(c.claim_id)}`}>{c.claim_id}</Link>
              {" · "}{c.status}{" · "}{new Date(c.created_at).toLocaleString()}
            </li>
          ))}
        </ul>
      )}
      <p><Link to="/claims">View all</Link></p>
    </>
  );
}