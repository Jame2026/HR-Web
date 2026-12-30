/** Shared class names of the Training catalog design. */
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] focus-visible:ring-offset-2";

export const catalogStyles = {
  primaryButton: `${button} bg-[#2F57DA] text-white hover:bg-[#2647B8]`,
  secondaryButton: `${button} border border-[#C3CADD] bg-white text-[#161B2E] hover:bg-[#F3F5FA] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800`,
  input: "h-[46px] w-full rounded-xl border border-[#C3CADD] bg-white text-sm text-[#161B2E] placeholder:text-[#5A627A] focus-visible:border-[#2F57DA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
  card: "rounded-2xl border border-[#E4E7F0] bg-white dark:border-slate-800 dark:bg-slate-900",
  text: "text-[#161B2E] dark:text-slate-100",
  muted: "text-[#5A627A] dark:text-slate-400",
  grid: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
} as const;
