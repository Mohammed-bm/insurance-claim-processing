import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useI18n } from "../i18n/I18n";
import { translations, type Key } from "../i18n/translations";
import StatusChip from "../components/StatusChip";
import { alert, btn } from "../components/Ui";
import type { ClaimSummary } from "../types";

const ROW = "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3.5 sm:grid-cols-[1.4fr_1fr_1.2fr]";

export default function Dashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [claims, setClaims] = useState<ClaimSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ClaimSummary[]>("/api/claims").then(setClaims).catch(e => setError(e.message));
  }, []);

  if (error) return <p className={alert} role="alert" dir="auto">{error}</p>;
  if (!claims) return <p className="text-muted" role="status">{t("loading")}</p>;

  const counts: Record<string, number> = {};
  for (const c of claims) counts[c.status] = (counts[c.status] ?? 0) + 1;

  const statusLabel = (s: string) => (`status_${s}` in translations.en ? t(`status_${s}` as Key) : s);

  const dateFormatter = new Intl.DateTimeFormat(
    lang === "ar" ? "ar-SA" : "en-GB",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: lang === "ar",
    }
  );

  const when = (iso: string) => dateFormatter.format(new Date(iso));

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight md:text-[28px]">
          {t("dashWelcome")}{" "}
          <bdi dir={user?.full_name ? "auto" : "ltr"}>
            {user?.full_name || user?.email}
          </bdi>
        </h1>
        <p className="mt-1 text-muted">{t("dashSub")}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-3.5">
          <b className="block text-[28px] font-extrabold leading-tight tabular-nums">
            {claims.length}
          </b>
          <span className="text-sm text-muted">{t("statTotal")}</span>
        </div>
        {Object.entries(counts).map(([status, n]) => (
          <div key={status}
            className={`rounded-xl border border-line bg-surface p-3.5 ${status === "completed" ? "border-s-4 border-s-brand" : ""}`}>
            <b className="block text-[28px] font-extrabold leading-tight tabular-nums">
              {n}
            </b>
            <span className="text-sm text-muted">{statusLabel(status)}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-dashed border-brand bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold">{t("newClaimQ")}</p>
        <Link to="/upload" className={`${btn} no-underline sm:w-auto`}>{t("uploadNew")}</Link>
      </div>

      <section>
        <h2 className="mb-2.5 text-base font-bold">{t("recent")}</h2>

        {claims.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-muted">{t("noClaims")}</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className={`${ROW} hidden bg-page text-[13px] font-semibold text-muted sm:grid`}>
              <span>{t("colClaim")}</span><span>{t("colStatus")}</span><span>{t("colCreated")}</span>
            </div>
            <ul className="divide-y divide-line">
              {claims.slice(0, 5).map(c => (
                <li key={c.claim_id}>
                  <Link to={`/claims/${encodeURIComponent(c.claim_id)}`} className={`${ROW} hover:bg-page`}>
                    <bdi className="truncate font-semibold text-brand">{c.claim_id}</bdi>
                    <StatusChip status={c.status} />
                    <span className="col-span-2 text-sm text-muted sm:col-span-1">
                      <bdi dir="auto">{when(c.created_at)}</bdi>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link
          to="/claims"
          className="inline-flex min-h-11 items-center justify-start text-start font-semibold text-brand hover:underline"
        >
          {t("viewAll")}
        </Link>
      </section>
    </div>
  );
}