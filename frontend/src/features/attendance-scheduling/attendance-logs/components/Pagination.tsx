import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface PaginationProps {
  totalCount: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  recordLabel?: string;
  embedded?: boolean;
}

export const Pagination = memo(function Pagination({
  totalCount,
  pageSize,
  setPageSize,
  page,
  setPage,
  totalPages,
  recordLabel = "attendance records",
  embedded = false,
}: PaginationProps) {
  const $ui = useAppUiText();
  if (totalCount === 0) return null;

  const safePage = Math.max(1, Math.min(page, totalPages));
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
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-card ${embedded ? "border-t border-border rounded-b-xl" : "mt-4 border border-border rounded-2xl"}`}>
      <div className={`${embedded ? "flex" : "hidden sm:flex"} items-center justify-center gap-3 flex-wrap`}>
        <p className="text-[11px] text-muted-foreground">
          {$ui("Showing")}{" "}
          <span className="font-semibold text-foreground">{pageStart}</span>–<span className="font-semibold text-foreground">{pageEnd}</span>{" "}
          {$ui("of")}{" "}
          <span className="font-semibold text-foreground">{totalCount}</span>{" "}
          {$ui(recordLabel)}
        </p>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{$ui("Per page")}</span>
          <select
            aria-label={$ui("Per page")}
            value={pageSize >= 999999 ? 999999 : pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-2 py-1 border border-border rounded-lg text-[11px] bg-white text-foreground focus:outline-none focus:border-primary cursor-pointer"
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
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setPage(Math.max(1, safePage - 1))}
          disabled={safePage === 1}
          aria-label={$ui("Previous page")}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-s-line" />
        </button>
        {pageWindow(safePage, totalPages).map((pageNumber, index) =>
          pageNumber === "..." ? (
            <span key={`ellipsis-${index}`} className="w-8 h-8 flex items-center justify-center text-[11px] text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={pageNumber}
              onClick={() => setPage(pageNumber)}
              aria-label={$ui("Page {{value0}}", { value0: (pageNumber) })}
              aria-current={pageNumber === safePage ? "page" : undefined}
              className={`w-8 h-8 flex items-center justify-center rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                pageNumber === safePage ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent"
              }`}
            >
              {pageNumber}
            </button>
          )
        )}
        <button
          onClick={() => setPage(Math.min(totalPages, safePage + 1))}
          disabled={safePage === totalPages}
          aria-label={$ui("Next page")}
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <i className="ri-arrow-right-s-line" />
        </button>
      </div>
    </div>
  );
});
