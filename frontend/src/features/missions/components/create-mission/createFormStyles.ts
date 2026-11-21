/**
 * Visual tokens for the Create Mission / Working Outside form so it matches
 * Create Change Status (employees/components/change-status). UI only.
 */
export { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

/** Rounded white card wrapping each form section. */
export const SECTION_CARD =
  "bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs";

/** Blue uppercase section heading. */
export const SECTION_TITLE = "text-sm font-bold text-[#0284c7] uppercase tracking-wider";

/** Vertical rhythm between field rows inside a section. */
export const SECTION_FIELDS = "space-y-4";

/** Text input / select, 36px tall like Change Status. */
export const INPUT =
  "w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]";

/** Multi-line textarea in the same style. */
export const TEXTAREA =
  "w-full px-3.5 py-2 border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y";
