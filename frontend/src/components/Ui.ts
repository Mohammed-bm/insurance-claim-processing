// Shared class strings so each page stays readable.
// 16px input text stops iOS zooming on focus; min-h-12 = 48px touch target.

export const lbl = "text-sm font-semibold";

export const field =
  "w-full rounded-[10px] border border-line bg-surface px-3.5 py-[13px] text-start text-base text-ink " +
  "placeholder:text-muted focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-soft";

export const btn =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-brand bg-brand " +
  "px-[18px] py-2.5 font-bold text-brand-ink hover:brightness-110 " +
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-line disabled:text-muted disabled:hover:brightness-100";

export const spinner =
  "h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-none";

export const alert =
  "rounded-[10px] border-s-4 border-bad bg-bad-soft px-3.5 py-[11px] text-sm font-semibold text-bad";

export const link = "font-semibold text-brand hover:underline";