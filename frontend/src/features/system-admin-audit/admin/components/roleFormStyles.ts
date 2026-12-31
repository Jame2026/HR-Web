/** Shared classes for the role popup, so every tab looks the same. */
// The app's global typography rules restyle every <label>, so size and weight need `!`.
export const labelClass = "mb-2 block !text-base !font-semibold text-[#0F172A] dark:text-foreground";

export const helperClass = "mt-1.5 text-[13px] text-[#64748B] dark:text-muted-foreground";

export const fieldClass =
  "h-11 w-full rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-[15px] text-[#334155] outline-none transition-shadow " +
  "focus:border-primary focus:ring-[3px] focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 " +
  "dark:border-border dark:bg-slate-800 dark:text-slate-100";

export const fieldIconClass = "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#64748B]";

export const linkButtonClass =
  "cursor-pointer rounded text-[13px] font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary";
