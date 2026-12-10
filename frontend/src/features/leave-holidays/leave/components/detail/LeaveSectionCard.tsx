import type { ReactNode } from "react";

interface LeaveSectionCardProps {
  title: string;
  children: ReactNode;
  className?: string;
  headerExtra?: ReactNode;
}

/**
 * Detail-style leave section: white surface, uppercase blue heading and a
 * divider, matching EMPLOYEE INFO / LEAVE TYPE INFO / ATTACHMENT INFO.
 */
export function LeaveSectionCard({
  title,
  children,
  className = "",
  headerExtra,
}: LeaveSectionCardProps) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:text-sky-400">
          {title}
        </h2>
        {headerExtra}
      </div>
      {children}
    </section>
  );
}
