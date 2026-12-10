import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ReactNode } from "react";

interface LeaveFormSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
  headerExtra?: ReactNode;
}

/** Change Status style section card: white surface, blue uppercase heading, 6px field rows. */
export function LeaveFormSection({ title, children, className = "", headerExtra }: LeaveFormSectionProps) {
  const $ui = useAppUiText();
  return (
    <section className={`leave-form-section rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 ${className}`}>
      <div className="leave-form-section-head mb-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:text-sky-400">{$ui(title)}</h3>
        {headerExtra}
      </div>
      {children}
    </section>
  );
}
