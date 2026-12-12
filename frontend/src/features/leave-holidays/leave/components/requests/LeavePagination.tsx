import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { pageWindow } from "../../dateUtils";

interface LeavePaginationProps {
  pageStart: number;
  pageEnd: number;
  totalRows: number;
  safePage: number;
  totalPages: number;
  setPage: (p: number) => void;
  pageSize?: number;
  setPageSize?: (size: number) => void;
}

export const LeavePagination = memo(function LeavePagination({
  pageStart,
  pageEnd,
  totalRows,
  safePage,
  totalPages,
  setPage,
  pageSize = 10,
  setPageSize,
}: LeavePaginationProps) {
  const $ui = useAppUiText();
  if (totalRows === 0) return null;

  return (
    <div className="hidden md:flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-white rounded-b-2xl border-t border-border text-xs text-muted-foreground">
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-[11px] text-muted-foreground">{$ui("Showing")}<span className="font-semibold text-foreground">{pageStart}</span>–<span className="font-semibold text-foreground">{pageEnd}</span>{" "}{$ui("of")}{" "}<span className="font-semibold text-foreground">{totalRows}</span>{$ui("leave records")}</p>

        {setPageSize && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">{$ui("Per page")}</span>
            <select
              value={pageSize >= 999999 ? 999999 : pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 border border-border rounded-[8px] text-[11px] bg-white text-foreground focus:outline-none focus:border-primary cursor-pointer"
            >
              {[
                { label: "10", value: 10 },
                { label: "20", value: 20 },
                { label: "50", value: 50 },
                { label: "100", value: 100 },
                { label: "500", value: 500 },
                { label: "All", value: 999999 },
              ].map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {$ui(opt.label)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setPage(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label={$ui("Previous page")}
          className="w-7 h-7 rounded-lg border border-border hover:bg-accent flex items-center justify-center text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <i className="ri-arrow-left-s-line" />
        </button>

        {pageWindow(safePage, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`ellipsis-${idx}`} className="w-7 h-7 flex items-center justify-center text-[11px] text-muted-foreground font-bold">
              …
            </span>
          ) : (
            <button
              key={`page-${p}`}
              onClick={() => setPage(Number(p))}
              aria-label={$ui("Page {{value0}}", { value0: (p) })}
              className={`w-7 h-7 flex items-center justify-center rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                safePage === p
                  ? "bg-primary text-primary-foreground"
                  : "border border-border hover:bg-accent text-foreground"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => setPage(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          aria-label={$ui("Next page")}
          className="w-7 h-7 rounded-lg border border-border hover:bg-accent flex items-center justify-center text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          <i className="ri-arrow-right-s-line" />
        </button>
      </div>
    </div>
  );
});
