import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Mirrors the Company Dashboard layout while its bundle or initial data loads. */
export function DashboardLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-background"
      aria-busy="true"
      aria-label={$ui("Loading dashboard")}
      role="status"
    >
      <div className="border-b border-border bg-card px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1600px] flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3 w-44" />
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-3.5 w-52" />
            </div>
            <Skeleton className="h-9 w-24 rounded-xl" />
          </div>
          <div className="grid max-w-xl grid-cols-3 gap-2 sm:gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-xl border border-border bg-muted p-3">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-2 h-6 w-12" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-24 rounded-lg" />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-3.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2.5 h-6 w-14" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4">
              <Skeleton className="size-10 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <Skeleton className="mb-4 h-4 w-40" />
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only">{$ui("Loading dashboard")}</span>
    </div>
  );
}
