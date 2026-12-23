import { Skeleton } from "@/shared/components/ui/skeleton";
import { useUiText } from "@/hooks/useUiText";

const JOINING_ROWS = 14;
const CONTRACT_ROWS = 6;

function SkeletonRows({ count }: Readonly<{ count: number }>) {
  return (
    <div className="space-y-3 max-w-xl">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <Skeleton className="h-4 w-24 sm:justify-self-end sm:mr-4" />
          <Skeleton className="h-[30px] w-full sm:col-span-2" />
        </div>
      ))}
    </div>
  );
}

export function OrgTabSkeleton() {
  const $ui = useUiText();
  return (
    <div role="status" aria-busy="true" aria-label={$ui("Loading...")} className="space-y-6">
      <div className="space-y-4">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Joining Info")}</h3>
        <SkeletonRows count={JOINING_ROWS} />
      </div>
      <div className="pt-6 border-t border-border w-full space-y-4">
        <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Contract Info")}</h3>
        <SkeletonRows count={CONTRACT_ROWS} />
      </div>
    </div>
  );
}
