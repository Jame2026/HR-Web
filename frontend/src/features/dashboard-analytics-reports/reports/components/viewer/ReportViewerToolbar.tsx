import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface ReportViewerToolbarProps {
  inTableSearch: string;
  setInTableSearch: (val: string) => void;
  pageSize: number | "all";
  setPageSize: (size: number | "all") => void;
  density: "comfortable" | "compact";
  setDensity: (d: "comfortable" | "compact") => void;
}

export const ReportViewerToolbar = memo(function ReportViewerToolbar({
  inTableSearch,
  setInTableSearch,
  pageSize,
  setPageSize,
  density,
  setDensity,
}: ReportViewerToolbarProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted">
      {/* Live In-Table Filter Search */}
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
        <input
          type="text"
          value={inTableSearch}
          onChange={(e) => setInTableSearch(e.target.value)}
          placeholder={$ui("Filter displayed records instantly...")}
          className="w-full pl-9 pr-8 py-1.5 bg-white border border-border rounded-lg text-xs focus:outline-none focus:border-primary transition-colors"
        />
        {inTableSearch && (
          <button
            onClick={() => setInTableSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-circle-fill text-xs" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Density switcher */}
        <div className="flex items-center bg-muted rounded-lg p-0.5 border border-border">
          <button
            onClick={() => setDensity("compact")}
            title={$ui("Compact row density")}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
              density === "compact" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Compact")}</button>
          <button
            onClick={() => setDensity("comfortable")}
            title={$ui("Comfortable row density")}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
              density === "comfortable" ? "bg-white text-primary shadow-2xs" : "text-muted-foreground hover:text-foreground"
            }`}
          >{$ui("Comfortable")}</button>
        </div>

        {/* Page Size Selector */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="hidden sm:inline">{$ui("Rows per page:")}</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value === "all" ? "all" : parseInt(e.target.value, 10))}
            className="px-2 py-1 bg-white border border-border rounded-lg text-xs font-semibold focus:outline-none focus:border-primary cursor-pointer"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value="all">{$ui("All")}</option>
          </select>
        </div>
      </div>
    </div>
  );
});
