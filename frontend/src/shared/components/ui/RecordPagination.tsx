import { ChevronLeft, ChevronRight } from "lucide-react";
import { useUiText } from "@/hooks/useUiText";

/** Page size that lists ask for when "All" is chosen. */
const ALL_ROWS = 999999;
const DEFAULT_SIZES = [10, 20, 50, 100];

interface RecordPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
  /** Leave out when the list does not know its total; the range is then hidden. */
  total?: number;
  sizes?: readonly number[];
  className?: string;
}

const arrowClass =
  "flex h-10 w-10 cursor-pointer items-center justify-center bg-muted text-foreground hover:bg-accent disabled:cursor-default disabled:text-muted-foreground/60 disabled:hover:bg-muted";

/** The footer under every record list: the range on the left, page size and "page / pages" on the right. */
export function RecordPagination({
  page, totalPages, pageSize, onPage, onPageSize, total, sizes = DEFAULT_SIZES, className = "border-t border-border",
}: Readonly<RecordPaginationProps>) {
  const ui = useUiText();
  if (total === 0) return null;
  const pages = Math.max(1, totalPages);
  const current = Math.max(1, Math.min(page, pages));
  const start = (current - 1) * pageSize + 1;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm ${className}`}>
      <p className="text-muted-foreground tabular-nums">
        {total !== undefined && `${ui("Showing")} ${start}–${Math.min(current * pageSize, total)} ${ui("of")} ${total}`}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        {onPageSize && (
          <label className="flex items-center gap-2 !text-sm !font-medium text-muted-foreground">
            {ui("Rows per page")}
            <select
              value={pageSize >= ALL_ROWS ? ALL_ROWS : pageSize}
              onChange={(event) => { onPageSize(Number(event.target.value)); onPage(1); }}
              className="h-10 w-24 cursor-pointer rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {sizes.map((size) => <option key={size} value={size}>{size === ALL_ROWS ? ui("All") : size}</option>)}
            </select>
          </label>
        )}
        <nav aria-label={ui("Pagination")} className="flex items-center overflow-hidden rounded-md">
          <button type="button" className={arrowClass} disabled={current <= 1} onClick={() => onPage(current - 1)} aria-label={ui("Previous page")}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span aria-live="polite" className="flex h-10 min-w-16 items-center justify-center bg-muted/50 px-3 font-semibold text-foreground tabular-nums">
            {current} / {pages}
          </span>
          <button type="button" className={arrowClass} disabled={current >= pages} onClick={() => onPage(current + 1)} aria-label={ui("Next page")}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
