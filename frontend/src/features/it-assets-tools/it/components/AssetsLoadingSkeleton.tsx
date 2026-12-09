import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Route-level loading skeleton mirroring the Assets & IT Management workspace. */
export function AssetsLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-background p-4 sm:p-6 lg:p-8 flex flex-col gap-6"
      aria-busy="true"
      aria-label={$ui("Loading assets")}
      role="status"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-md" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Skeleton className="h-9 w-full sm:w-72" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-24" />
          </div>
        </div>
        <div className="flex flex-col divide-y divide-border p-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr] items-center gap-4 py-3.5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 shrink-0 rounded-md" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-6 w-20 rounded-sm" />
            </div>
          ))}
        </div>
      </section>
      <span className="sr-only">{$ui("Loading assets")}</span>
    </div>
  );
}
