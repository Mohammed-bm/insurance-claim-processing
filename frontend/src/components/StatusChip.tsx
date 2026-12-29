import { useI18n } from "../i18n/I18n";
import { translations, type Key } from "../i18n/translations";

export default function StatusChip({ status }: { status: string }) {
  const { t, lang } = useI18n();

  const key = `status_${status}`;
  const label = key in translations.en ? t(key as Key) : status;

  const tone =
    status === "completed"
      ? "bg-brand-soft text-brand"
      : status === "failed" || status === "error"
        ? "bg-bad-soft text-bad"
        : "bg-line text-muted";

  return (
    <span
      dir={lang === "ar" ? "rtl" : "ltr"}
      data-status={status}
      className={`inline-flex w-max items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-bold ${tone}`}
    >
      <span
        className="h-[7px] w-[7px] shrink-0 rounded-full bg-current"
        aria-hidden="true"
      />
      <bdi>{label}</bdi>
    </span>
  );
}
