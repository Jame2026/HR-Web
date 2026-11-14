import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface RecycleBinHeaderProps {
  working: boolean;
  totalCount?: number;
  onRefresh: () => void;
}

export const RecycleBinHeader = memo(function RecycleBinHeader({
  working,
  totalCount = 0,
  onRefresh,
}: RecycleBinHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
      <div>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-muted-foreground uppercase tracking-widest">
          <span>{$ui("WORKSPACE")}</span>
          <span className="text-slate-300">/</span>
          <span className="text-foreground">{$ui("SYSTEM ADMIN")}</span>
        </div>
        <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Recycle Bin")}</h1>
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-muted text-foreground border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            {totalCount}{" "}{$ui("deleted item")}{totalCount === 1 ? "" : "s"}
          </span>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">{$ui("Review, restore, or permanently purge soft-deleted records across all organization modules.")}</p>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={working}
        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white text-foreground hover:text-foreground hover:bg-accent border border-input text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
      >
        <i className={`ri-refresh-line text-sm ${working ? "animate-spin text-[#0088cc]" : ""}`} />
        <span>{$ui("Refresh")}</span>
      </button>
    </div>
  );
});
