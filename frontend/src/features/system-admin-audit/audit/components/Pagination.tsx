import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface PaginationProps {
  totalCount: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
}

export const Pagination = memo(function Pagination({
  totalCount,
  pageSize,
  setPageSize,
  page,
  setPage,
  totalPages,
}: PaginationProps) {
  const $ui = useAppUiText();
  if (totalCount === 0) return null;

  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * pageSize + 1;
  const pageEnd = Math.min(safePage * pageSize, totalCount);

  const pageWindow = (current: number, total: number): (number | "...")[] => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const pages: (number | "...")[] = [1];
    if (current > 3) pages.push("...");
    for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
    if (current < total - 2) pages.push("...");
    pages.push(total);
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-border bg-muted">
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-[11px] text-muted-foreground">{$ui("Showing")}<span className="font-semibold text-foreground">{pageStart}</span>–<span className="font-semibold text-foreground">{pageEnd}</span>{" "}{$ui("of")}{" "}<span className="font-semibold text-foreground">{totalCount}</span>{$ui("events")}</p>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{$ui("Per page")}</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-2 py-1 border border-border rounded-lg text-[11px] bg-white text-foreground focus:outline-none focus:border-primary cursor-pointer"
          >
            {[10, 15, 30, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={safePage === 1}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-s-line" />
        </button>
        {pageWindow(safePage, totalPages).map((p, i) =>
          p === "..." ? (
            <span key={`ellipsis-${i}`} className="w-8 h-8 flex items-center justify-center text-[11px] text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={`w-8 h-8 flex items-center justify-center rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                p === safePage ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent"
              }`}
            >
              {p}
            </button>
          )
        )}
        <button
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage === totalPages}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <i className="ri-arrow-right-s-line" />
        </button>
      </div>
    </div>
  );
});
