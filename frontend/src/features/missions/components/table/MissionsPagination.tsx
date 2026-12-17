import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { pageWindow } from "@/features/leave-holidays/leave/dateUtils";

/** "Show all" choice in the page-size list. */
const ALL_ROWS = 999999;
const PAGE_SIZES = [10, 20, 50, 100, 500, ALL_ROWS];

interface MissionsPaginationProps {
  pageStart: number;
  pageEnd: number;
  totalRows: number;
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
  pageSize: number;
  setPageSize: (size: number) => void;
}

/** Footer of the missions list: "Showing 1–10 of 42 missions", page size and page buttons, as in the Leave list. */
export const MissionsPagination = memo(function MissionsPagination({
  pageStart, pageEnd, totalRows, page, totalPages, setPage, pageSize, setPageSize,
}: MissionsPaginationProps) {
  const $ui = useAppUiText();
  if (totalRows === 0) return null;
  const pageButton = "flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-white px-5 py-3.5 text-xs text-muted-foreground sm:flex-row">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[11px]">
          {$ui("Showing")} <span className="font-semibold text-foreground">{pageStart}</span>–<span className="font-semibold text-foreground">{pageEnd}</span>{" "}
          {$ui("of")} <span className="font-semibold text-foreground">{totalRows}</span> {$ui("missions")}
        </p>
        <label className="flex items-center gap-1.5">
          <span className="text-[11px]">{$ui("Per page")}</span>
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="cursor-pointer rounded-[8px] border border-border bg-white px-2 py-1 text-[11px] text-foreground focus:border-primary focus:outline-none"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size === ALL_ROWS ? $ui("All") : size}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label={$ui("Previous page")}
          className={`${pageButton} border border-border hover:bg-accent`}>
          <i className="ri-arrow-left-s-line" aria-hidden="true" />
        </button>
        {pageWindow(page, totalPages).map((p, idx) =>
          p === "..." ? (
            <span key={`ellipsis-${idx}`} className="flex h-7 w-7 items-center justify-center text-[11px] font-bold">…</span>
          ) : (
            <button
              type="button"
              key={`page-${p}`}
              onClick={() => setPage(p)}
              aria-label={$ui("Page {{value0}}", { value0: p })}
              aria-current={page === p ? "page" : undefined}
              className={`${pageButton} text-[12px] font-semibold ${page === p ? "bg-primary text-primary-foreground" : "border border-border text-foreground hover:bg-accent"}`}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages} aria-label={$ui("Next page")}
          className={`${pageButton} border border-border hover:bg-accent`}>
          <i className="ri-arrow-right-s-line" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
