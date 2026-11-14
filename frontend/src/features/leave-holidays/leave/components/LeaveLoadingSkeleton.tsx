import { useUiText as useAppUiText } from "@/hooks/useUiText";
const SkeletonBlock = ({ className }: { className: string }) => (
  <div className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />
);

/** Mirrors the Leave hub while its initial data is being fetched. */
export function LeaveLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-muted p-4 sm:p-6 lg:p-8"
      aria-busy="true"
      aria-label={$ui("Loading leave data")}
      role="status"
    >
      <div className="space-y-4 md:space-y-6">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-32" />
            <SkeletonBlock className="h-8 w-48" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock className="h-9 w-20" />
            <SkeletonBlock className="h-9 w-28" />
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="rounded-xl border border-border bg-white p-4 shadow-sm">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="mt-3 h-7 w-12" />
              <SkeletonBlock className="mt-3 h-3 w-20" />
            </div>
          ))}
        </section>

        <div className="flex gap-2 border-b border-border">
          {[0, 1, 2].map((item) => <SkeletonBlock key={item} className="mb-3 h-8 w-24" />)}
        </div>

        <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:justify-between">
            <SkeletonBlock className="h-9 w-full sm:w-72" />
            <SkeletonBlock className="h-9 w-28" />
          </div>
          <div className="space-y-4 p-4">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 border-b border-border pb-4 last:border-0">
                <div className="flex items-center gap-3"><SkeletonBlock className="h-8 w-8 rounded-full" /><SkeletonBlock className="h-4 w-28" /></div>
                <SkeletonBlock className="h-4 w-20" />
                <SkeletonBlock className="h-4 w-16" />
                <SkeletonBlock className="h-6 w-20" />
              </div>
            ))}
          </div>
        </section>
      </div>
      <span className="sr-only">{$ui("Loading leave data")}</span>
    </div>
  );
}
