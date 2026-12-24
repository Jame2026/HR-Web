import type { ReactNode } from "react";

interface LeaveInfoRowProps {
  label: string;
  children: ReactNode;
}

/** Label/value row used by the detail page and the create-page live previews. */
export function LeaveInfoRow({ label, children }: LeaveInfoRowProps) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 py-1.5 sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)]">
      <dt className="font-medium text-slate-600 dark:text-slate-300">{label}</dt>
      <dd className="min-w-0 break-words text-slate-700 dark:text-slate-200">{children}</dd>
    </div>
  );
}
