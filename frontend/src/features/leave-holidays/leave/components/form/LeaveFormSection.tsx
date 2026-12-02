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
    <section className={`rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-border dark:bg-card ${className}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#0284c7]">{$ui(title)}</h3>
        {headerExtra}
      </div>
      {children}
    </section>
  );
}
