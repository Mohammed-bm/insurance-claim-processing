import { useI18n } from "../i18n/I18n";
import { translations, type Key } from "../i18n/translations";

// Shows a translated, colour-coded status. Unknown statuses fall back to the raw text.
export default function StatusChip({ status }: { status: string }) {
  const { t } = useI18n();
  const key = `status_${status}`;
  const label = key in translations.en ? t(key as Key) : status;

  const tone =
    status === "completed" ? "bg-brand-soft text-brand"
    : status === "failed" || status === "error" ? "bg-bad-soft text-bad"
    : "bg-line text-muted";                      // processing, pending, anything else

  return (
    <span className={`inline-flex w-max items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-bold ${tone}`}>
      <span className="h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}