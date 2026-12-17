import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Mirrors the Leave hub while its initial data is being fetched. */
export function LeaveLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-background p-3 sm:p-4 lg:p-5"
      aria-busy="true"
      aria-label={$ui("Loading leave data")}
      role="status"
    >
      <div className="flex flex-col gap-4 md:gap-6">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-8 w-48" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-28" />
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-7 w-12" />
              <Skeleton className="mt-3 h-3 w-20" />
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:justify-between">
            <Skeleton className="h-9 w-full sm:w-72" />
            <Skeleton className="h-9 w-28" />
          </div>
          <div className="flex flex-col gap-4 p-4">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-border pb-4 last:border-0">
                <div className="flex items-center gap-3"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-28" /></div>
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </section>
      </div>
      <span className="sr-only">{$ui("Loading leave data")}</span>
    </div>
  );
}
