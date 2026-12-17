import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Route-level loading skeleton mirroring Self-Service (mobile home & desktop view). */
export function SelfServiceLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="w-full min-h-screen bg-background p-3 sm:p-4 lg:p-5 flex flex-col gap-5"
      aria-busy="true"
      aria-label={$ui("Loading self-service")}
      role="status"
    >
      <div className="hidden md:flex items-center justify-between border-b border-border/70 pb-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-8 w-56" />
        </div>
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-32" />
          </div>
          <Skeleton className="h-11 w-28 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 md:hidden">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>

      <div className="hidden sm:grid grid-cols-5 gap-2 rounded-xl border border-border bg-muted/60 p-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm flex flex-col gap-3">
        <Skeleton className="h-5 w-40" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
      <span className="sr-only">{$ui("Loading self-service")}</span>
    </div>
  );
}
