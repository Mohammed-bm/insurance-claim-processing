// src/pages/History.tsx
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useI18n } from "../i18n/I18n";
import StatusChip from "../components/StatusChip";
import { alert } from "../components/Ui";
import type { ClaimSummary } from "../types";

const ROW = "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3.5 sm:grid-cols-[1.4fr_1fr_1.2fr]";

export default function History() {
  const { t, lang } = useI18n();
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ClaimSummary[]>("/api/claims").then(setClaims).catch(e => setError(e.message));
  }, []);

  if (error) return <p className={alert} role="alert" dir="auto">{error}</p>;
  if (!claims) return <p className="text-muted" role="status">{t("loading")}</p>;

  const when = (iso: string) =>
    new Date(iso).toLocaleString(lang === "ar" ? "ar" : "en-GB", { dateStyle: "medium", timeStyle: "short" });

  if (!claims.length) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-muted">
        {t("noClaims")}{" "}
        <Link to="/upload" className="font-semibold text-brand hover:underline">{t("uploadOne")}</Link>
      </p>
    );
  }

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight md:text-[28px]">{t("histTitle")}</h1>
        <p className="mt-1 text-muted">{t("histSub")}</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className={`${ROW} hidden bg-page text-[13px] font-semibold text-muted sm:grid`}>
          <span>{t("colClaim")}</span><span>{t("colStatus")}</span><span>{t("colCreated")}</span>
        </div>
        <ul className="divide-y divide-line">
          {claims.map(c => (
            <li key={c.claim_id}>
              <Link to={`/claims/${encodeURIComponent(c.claim_id)}`} className={`${ROW} hover:bg-page`}>
                <bdi className="truncate font-semibold text-brand">{c.claim_id}</bdi>
                <StatusChip status={c.status} />
                <span className="col-span-2 text-sm text-muted sm:col-span-1">{when(c.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}