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

  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-t border-border/50 bg-card px-4 py-3">
      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-[11px] text-muted-foreground">{$ui("Showing")} {pageStart}–{pageEnd}{" "}{$ui("of")}{" "}{totalCount} {$ui("announcements")}</p>
        <div className="flex items-center gap-1.5">
          <select
            value={pageSize}
            aria-label={$ui("Announcements per page")}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-border/60 bg-card px-1.5 py-1 text-[11px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30"
          >
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>

      <nav className="flex items-center gap-2" aria-label={$ui("Announcement pagination")}>
        <button
          type="button"
          aria-label={$ui("Previous page")}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={safePage === 1}
          className="flex size-7 items-center justify-center rounded border border-border/60 text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30"
        >
          <i className="ri-arrow-left-s-line" />
        </button>
        <span className="min-w-9 text-center text-[11px] tabular-nums text-muted-foreground" aria-live="polite">{safePage} / {totalPages}</span>
        <button
          type="button"
          aria-label={$ui("Next page")}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={safePage === totalPages}
          className="flex size-7 items-center justify-center rounded border border-border/60 text-muted-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30"
        >
          <i className="ri-arrow-right-s-line" />
        </button>
      </nav>
    </div>
  );
});
