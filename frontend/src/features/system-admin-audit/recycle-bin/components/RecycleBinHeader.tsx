import { memo } from "react";
import { useUiText } from "@/hooks/useUiText";

interface RecycleBinHeaderProps {
  totalCount: number;
  moduleCount: number;
  loading: boolean;
  working: boolean;
  onRefresh: () => void;
}

export const RecycleBinHeader = memo(function RecycleBinHeader({
  totalCount,
  moduleCount,
  loading,
  working,
  onRefresh,
}: RecycleBinHeaderProps) {
  const $ui = useUiText();
  const busy = loading || working;
  const refreshLabel = $ui("Refresh");

  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{$ui("Recycle Bin")}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {$ui("{{total}} deleted items from {{n}} modules. Restore them or delete them forever.", {
            total: totalCount,
            n: moduleCount,
          })}
        </p>
      </div>
      <button
        id="recycle-bin-refresh"
        type="button"
        title={refreshLabel}
        aria-label={refreshLabel}
        aria-disabled={busy}
        onClick={busy ? undefined : onRefresh}
        className="d-btn h-10 min-h-10 shrink-0 gap-2 px-3 text-sm normal-case rounded-lg border-[#dfe3ec] bg-white text-[#2b52d1] shadow-sm hover:border-[#2b52d1] hover:bg-blue-50 focus-visible:outline-[#2b52d1] aria-disabled:cursor-wait aria-disabled:opacity-60"
      >
        <i aria-hidden="true" className={`ri-refresh-line text-lg ${loading ? "motion-safe:animate-spin" : ""}`} />
        <span className="hidden sm:inline">{refreshLabel}</span>
      </button>
    </header>
  );
});
