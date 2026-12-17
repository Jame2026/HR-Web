import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Route-level loading skeleton mirroring the Attendance hub layout. */
export function AttendanceLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 flex flex-col gap-6"
      aria-busy="true"
      aria-label={$ui("Loading attendance")}
      role="status"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-44" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-14" />
            <Skeleton className="mt-2 h-3 w-20" />
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Skeleton className="h-9 w-full sm:w-72" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>
        <div className="flex flex-col divide-y divide-border p-4">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="grid grid-cols-[1fr_2fr_1fr_1fr_1fr] items-center gap-4 py-3.5">
              <Skeleton className="h-4 w-20" />
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-6 w-20 rounded-sm" />
            </div>
          ))}
        </div>
      </section>
      <span className="sr-only">{$ui("Loading attendance")}</span>
    </div>
  );
}
