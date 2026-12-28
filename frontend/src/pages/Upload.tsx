import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { post } from "../api";
import { useI18n } from "../i18n/I18n";
import { makeClaim } from "../utils/sampleClaim";
import { alert, btn, field, lbl, spinner } from "../components/Ui";

const MAX_FILES = 20;      // keep in sync with MAX_FILES in main.py
const MAX_FILE_MB = 20;    // keep in sync with MAX_FILE_MB in main.py

const fmt = (b: number) =>
  b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
const keyOf = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

export default function Upload() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [claimId, setClaimId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const problems: string[] = [];
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!f.name.toLowerCase().endsWith(".pdf")) { problems.push(t("errNotPdf", { name: f.name })); continue; }
      if (f.size === 0) { problems.push(t("errEmpty", { name: f.name })); continue; }
      if (f.size > MAX_FILE_MB * 1024 * 1024) { problems.push(t("errTooBig", { name: f.name, mb: MAX_FILE_MB })); continue; }
      if (next.some(x => keyOf(x) === keyOf(f))) continue;               // already added
      if (next.length >= MAX_FILES) { problems.push(t("errMax", { n: MAX_FILES })); break; }
      next.push(f);
    }
    setFiles(next);
    setError(problems.join(". "));
    if (inputRef.current) inputRef.current.value = "";                   // lets you re-pick the same file
  }

  const removeFile = (i: number) => setFiles(files.filter((_, idx) => idx !== i));

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (!busy) addFiles(e.dataTransfer.files);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!files.length) return;
    setBusy(true); setError(""); setNote("");
    try {
      const form = new FormData();
      if (claimId.trim()) form.append("claim_id", claimId.trim());
      files.forEach(f => form.append("files", f));                       // same field name repeated
      const res = await post<{ claim_id: string }>("/process-claim", form);
      sessionStorage.setItem(
        `claim-processing-start:${res.claim_id}`,
        String(Date.now())
      );
      navigate(`/claims/${encodeURIComponent(res.claim_id)}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Downloads a random sample claim PDF; the user then picks it in the box above.
  async function downloadSample() {
    try {
      const c = await makeClaim();

      const blob = new Blob(
        [c.bytes.buffer as ArrayBuffer],
        { type: "application/zip" }
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");

      a.href = url;
      a.download = c.name;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNote(`Generated 5 sample documents: ${c.name}`);
    } catch (error) {
      console.error(error);
      setNote(t("genFail"));
    }
  }

  const total = files.reduce((n, f) => n + f.size, 0);
  const n = files.length;
  const countLabel = n === 1 ? t("filesOne") : n === 2 ? t("filesTwo") : n <= 10 ? t("filesFew", { n }) : t("filesMany", { n });

  return (
    <form onSubmit={onSubmit} className="mx-auto grid w-full max-w-[520px] content-start gap-3.5 py-2">
      <div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight md:text-[28px]">{t("upTitle")}</h1>
        <p className="mt-1 text-muted">{t("upSub")}</p>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor="claimId" className={lbl}>
          {t("claimId")} <small className="font-medium text-muted">{t("claimIdOpt")}</small>
        </label>
        <input id="claimId" className={field} dir="auto" placeholder={t("claimIdPh")}
          value={claimId} onChange={e => setClaimId(e.target.value)} />
        <p className="text-[13px] text-muted">{t("claimIdHint")}</p>
      </div>

      <label
        htmlFor="pdfs"
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={
          "grid cursor-pointer gap-1 rounded-xl border-2 border-dashed px-4 py-7 text-center " +
          "focus-within:ring-4 focus-within:ring-brand-soft " +
          (dragging ? "border-brand bg-brand-soft text-ink" : "border-line bg-surface text-muted hover:border-brand hover:text-ink")
        }
      >
        <strong className="text-base text-ink">{t("dropTitle")}</strong>
        <span className="text-sm">{t("dropSub", { n: MAX_FILES, mb: MAX_FILE_MB })}</span>
        <input id="pdfs" ref={inputRef} type="file" accept="application/pdf,.pdf" multiple className="sr-only"
          disabled={busy} onChange={e => addFiles(e.target.files)} />
      </label>

      {n > 0 && (
        <div className="grid gap-2.5">
          <ul className="grid gap-2">
            {files.map((f, i) => (
              <li key={keyOf(f)} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
                <span className="grid h-10 w-9 shrink-0 place-items-center rounded bg-bad-soft text-[11px] font-extrabold text-bad">PDF</span>
                <div className="min-w-0 flex-1">
                  <bdi className="block truncate font-semibold">{f.name}</bdi>
                  <span className="text-sm text-muted">{fmt(f.size)}</span>
                </div>
                <button type="button" onClick={() => removeFile(i)} disabled={busy}
                  className="min-h-10 shrink-0 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-page disabled:opacity-50">
                  {t("remove")}
                </button>
              </li>
            ))}
          </ul>
          <small className="text-muted">{t("totalSize", { files: countLabel, size: fmt(total) })}</small>
        </div>
      )}

      {error && <p className={alert} role="alert" dir="auto">{error}</p>}

      <button className={btn} disabled={busy || !n} aria-busy={busy}>
        {busy && <span className={spinner} aria-hidden="true" />}
        {busy ? t("uploading") : t("uploadBtn")}
      </button>

      <div className="rounded-xl border border-dashed border-line bg-surface p-3.5">
        <strong className="block">{t("noClaim")}</strong>
        <button type="button" onClick={downloadSample}
          className="min-h-11 text-start font-semibold text-brand underline">
          {t("genClaim")}
        </button>
        {note && <p className="text-sm text-muted" role="status" dir="auto">{note}</p>}
      </div>
    </form>
  );
}