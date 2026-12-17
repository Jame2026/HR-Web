import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Skeleton } from "@/shared/components/ui/skeleton";

/** Route-level fallback shown while the Company Dashboard bundle loads. */
export function DashboardLoadingSkeleton() {
  const $ui = useAppUiText();
  return (
    <div
      className="min-h-screen bg-background"
      aria-busy="true"
      aria-label={$ui("Loading dashboard")}
      role="status"
    >
      <div className="flex flex-col gap-5 p-3 sm:p-4 lg:p-5">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
      <span className="sr-only">{$ui("Loading dashboard")}</span>
    </div>
  );
}
