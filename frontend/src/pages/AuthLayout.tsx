import type { ReactNode } from "react";
import { LangToggle, useI18n } from "../i18n/I18n";

type Props = {
  hero: string;
  blurb: string;
  chips?: string[];
  children: ReactNode;
};

export default function AuthLayout({ hero, blurb, chips = [], children }: Props) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] md:flex-row">
      <section className="flex flex-col gap-3.5 bg-brand px-5 pb-[26px] pt-[22px] text-brand-ink md:flex-1 md:justify-between md:gap-0 md:p-14">
        <div className="flex items-center gap-[9px] font-extrabold tracking-tight">
          <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-brand-ink" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full border-[2.5px] border-brand border-t-transparent" />
          </span>
          {t("brand")}
        </div>

        <div>
          <h2 className="max-w-[16ch] text-2xl font-extrabold leading-tight tracking-tight md:text-[34px]">{hero}</h2>
          <p className="mt-3.5 hidden max-w-[34ch] opacity-85 md:block">{blurb}</p>
        </div>

        <div className="hidden flex-wrap gap-2.5 md:flex">
          {chips.map(c => (
            <span key={c} className="rounded-full border border-current px-3 py-1 text-[13px] font-semibold opacity-80">{c}</span>
          ))}
        </div>
      </section>

      <section className="relative flex flex-1 flex-col px-5 pb-8 pt-4 md:items-center md:justify-center md:p-8">
        <div className="mb-4 flex justify-end md:absolute md:end-5 md:top-5 md:mb-0">
          <LangToggle />
        </div>
        {children}
      </section>
    </div>
  );
}