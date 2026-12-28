import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, fetchFileBlob } from "../api";
import type { ClaimDetail, DocumentInfo } from "../types";

function JsonBlock({ title, data }: { title: string; data: unknown }) {
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-slate-800">
        {title}
      </summary>
      <pre className="mt-3 max-h-96 overflow-auto rounded-lg bg-slate-50 p-4 text-xs text-slate-700">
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
        <p className="text-sm font-medium text-teal-700">CLAIMS DESK / CLAIM DETAILS</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Claim {claim?.claim_id ?? claimId}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Document verification and AI assessment
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Processing status</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {claim ? claim.status.replaceAll("_", " ") : "Loading claim…"}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${completed ? "bg-green-100 text-green-800" :
            failed ? "bg-red-100 text-red-800" :
              "bg-amber-100 text-amber-800"
            }`}>
            {completed ? "Completed" : failed ? "Failed" : "AI processing"}
          </span>
        </div>

        {processing && (
          <div className="mt-5 rounded-xl bg-slate-50 p-5 text-center">
            <p className="text-sm font-medium text-slate-600">
              AI claim assessment in progress
            </p>

            <p className="my-2 font-mono text-4xl font-bold text-teal-700">
              {remaining < 0 ? "-" : ""}
              {String(Math.floor(Math.abs(remaining) / 60)).padStart(2, "0")}:
              {String(Math.abs(remaining) % 60).padStart(2, "0")}
            </p>

            {remaining >= 0 ? (
              <p className="text-sm text-slate-500">
                Extracting and validating your claim documents…
              </p>
            ) : (
              <p className="text-sm font-medium text-amber-700">
                Sorry, it's taking longer than expected. We're still processing your claim.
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
            Claim processing failed. Please check the uploaded documents or contact support.
          </div>
        )}

        {claim?.result?.decision && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Assessment decision</p>
              <p className="mt-1 font-semibold text-slate-900">
                {claim.result.decision.replaceAll("_", " ")}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Calculated total</p>
              <p className="mt-1 font-semibold text-slate-900">
                {claim.result.calculated_total ?? "Not available"}
              </p>
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Uploaded documents</h2>
          <span className="text-sm text-slate-500">{docs.length} documents</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {docs.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-800">{d.filename}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {d.page_count ?? "?"} pages
                </p>
              </div>
              <button
                onClick={() => openPdf(d)}
                className="shrink-0 rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                View PDF
              </button>
            </div>
          ))}
        </div>
      </section>

      {claim?.result && (
        <section className="grid gap-3">
          <h2 className="text-lg font-bold text-slate-900">AI extracted information</h2>
          <JsonBlock title="Identity details" data={claim.result.identity_details} />
          <JsonBlock title="Discharge summary" data={claim.result.discharge_summary} />
          <JsonBlock title="Itemized hospital bill" data={claim.result.itemized_bill} />
          <JsonBlock title="Full assessment result" data={claim.result} />
        </section>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </main>
  );
}