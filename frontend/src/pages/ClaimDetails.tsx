import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, fetchFileBlob } from "../api";
import type { ClaimDetail, DocumentInfo } from "../types";
import { useI18n } from "../i18n/I18n";
import { translations, type Key } from "../i18n/translations";

function JsonBlock({ title, data }: { title: string; data: unknown }) {
  return (
    <details
      dir="rtl"
      className="rounded-xl border border-slate-200 bg-white p-4"
    >
      <summary className="cursor-pointer font-semibold text-slate-800">
        {title}
      </summary>

      <pre
        dir="ltr"
        className="mt-3 max-h-96 overflow-auto rounded-lg bg-slate-50 p-4 text-left text-xs text-slate-700"
        style={{ unicodeBidi: "isolate", direction: "ltr" }}
      >
        {JSON.stringify(data ?? null, null, 2)}
      </pre>
    </details>
  );
}

export default function ClaimDetails() {
  const { claimId = "" } = useParams();
  const { t, lang } = useI18n();
  const statusLabel = (value: string) => {
    const key = `status_${value.toLowerCase()}`;
    return key in translations.en ? t(key as Key) : value;
  };
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [docs, setDocs] = useState<DocumentInfo[]>([]);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(120);

  const id = encodeURIComponent(claimId);

  // Two-minute display timer. It does not cancel backend processing.
  useEffect(() => {
    const key = `claim-processing-start:${claimId}`;

    let startedAt = Number(sessionStorage.getItem(key));

    if (!startedAt) {
      startedAt = Date.now();
      sessionStorage.setItem(key, String(startedAt));
    }

    const updateTimer = () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setRemaining(120 - elapsed);
    };

    updateTimer();

    const timer = window.setInterval(updateTimer, 1000);

    return () => window.clearInterval(timer);
  }, [claimId]);

  // Fetch immediately, then keep checking for the real backend result.
  useEffect(() => {
    let stopped = false;

    const load = async () => {
      if (stopped) return;

      try {
        const result = await api<ClaimDetail>(`/api/claims/${id}`);
        if (stopped) return;

        setClaim(result);

        if (["completed", "failed"].includes(result.status.toLowerCase())) {
          stopped = true;
        }
      } catch (e) {
        if (!claim) setError((e as Error).message);
      }

      try {
        const documents = await api<DocumentInfo[]>(
          `/api/claims/${id}/documents`
        );
        if (!stopped) setDocs(documents);
      } catch {
        // Keep the page usable if document refresh temporarily fails.
      }
    };

    load();
    const poll = window.setInterval(load, 3000);

    return () => {
      stopped = true;
      window.clearInterval(poll);
    };
  }, [id]);

  async function openPdf(d: DocumentInfo) {
    try {
      const blob = await fetchFileBlob(
        `/api/documents/${d.id}/download?inline=true`
      );
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const status = claim?.status?.toLowerCase() ?? "";
  const processing = status === "processing";
  const completed = status === "completed";
  const failed = status === "failed";

  if (error && !claim) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
        Could not load claim: {error}
      </div>
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-6 py-6">
      <header>
        <p className="text-sm font-medium text-teal-700">
          {t("claimsDesk")} / {t("claimDetails")}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          {lang === "ar" ? "المطالبة" : "Claim"}{" "}
          <bdi dir="ltr">{claim?.claim_id ?? claimId}</bdi>
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {t("documentVerification")}
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">{t("processingStatus")}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {claim ? statusLabel(claim.status) : "Loading claim…"}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${completed ? "bg-green-100 text-green-800" :
            failed ? "bg-red-100 text-red-800" :
              "bg-amber-100 text-amber-800"
            }`}>
            {completed ? t("status_completed") : failed ? t("status_failed") : t("aiProcessing")}
          </span>
        </div>

        {processing && (
          <div className="mt-5 rounded-xl bg-slate-50 p-5 text-center">
            <p className="text-sm font-medium text-slate-600">
              {t("aiInProgress")}
            </p>

            <p className="my-2 font-mono text-4xl font-bold text-teal-700">
              {remaining < 0 ? "-" : ""}
              {String(Math.floor(Math.abs(remaining) / 60)).padStart(2, "0")}:
              {String(Math.abs(remaining) % 60).padStart(2, "0")}
            </p>

            {remaining >= 0 ? (
              <p className="text-sm text-slate-500">
                {t("extractingDocuments")}
              </p>
            ) : (
              <p className="text-sm font-medium text-amber-700">
                {t("takingLonger")}
              </p>
            )}
          </div>
        )}

        {completed && (
          <div className="mt-4 rounded-xl bg-green-50 p-4 text-sm text-green-800">
            AI processing completed. Your claim assessment is ready.
          </div>
        )}

        {failed && (
          <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">
            Claim processing failed. Please check the {t("uploadedDocuments")} or contact support.
          </div>
        )}

        {claim?.result?.decision && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{t("assessmentDecision")}</p>
              <p className="mt-1 font-semibold text-slate-900">
                {claim.result.decision.replaceAll("_", " ")}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">{t("calculatedTotal")}</p>
              <p className="mt-1 font-semibold text-slate-900">
                {claim.result.calculated_total ?? "Not available"}
              </p>
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{t("uploadedDocuments")}</h2>
          <span className="text-sm text-slate-500">{t("documentsCount", { n: docs.length })}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {docs.map((d) => (
            <div
              key={d.id}
              className="flex min-w-0 flex-col items-stretch gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-start font-medium text-slate-800">
                  <bdi dir="auto">{d.filename}</bdi>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t("pagesCount", { n: d.page_count ?? "?" })}
                </p>
              </div>
              <button
                onClick={() => openPdf(d)}
                className="shrink-0 rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"              >
                {t("viewPdf")}
              </button>
            </div>
          ))}
        </div>
      </section>

      {claim?.result && (
        <section className="grid gap-3">
          <h2 className="text-lg font-bold text-slate-900">{t("extractedInfo")}</h2>
          <JsonBlock title={t("identityDetails")} data={claim.result.identity_details} />
          <JsonBlock title={t("dischargeSummary")} data={claim.result.discharge_summary} />
          <JsonBlock title={t("itemizedBill")} data={claim.result.itemized_bill} />
          <JsonBlock title={t("fullAssessment")} data={claim.result} />
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </main>
  );
}