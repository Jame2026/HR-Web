import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface RecordsTableSkeletonProps {
  columns?: number;
  rows?: number;
}

/** Keeps the record-list layout stable while the API data is loading. */
export function RecordsTableSkeleton({ columns = 8, rows = 7 }: RecordsTableSkeletonProps) {
  const $ui = useAppUiText();
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900" aria-busy="true" role="status">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4 dark:border-slate-800">
        <div className="h-3 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-3 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="space-y-0 divide-y divide-border">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid min-w-[760px] grid-cols-12 items-center gap-4 px-5 py-4">
            {Array.from({ length: columns }, (_, column) => (
              <div
                key={column}
                className={`h-3 animate-pulse rounded bg-slate-200 dark:bg-slate-700 ${column === 0 ? "col-span-2" : "col-span-1"}`}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">{$ui("Loading records")}</span>
    </div>
  );
}
