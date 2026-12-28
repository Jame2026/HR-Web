import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getPageItems, PAGE_SIZES } from "../utils/pagination";

const PAGE_BUTTON =
  "inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm font-medium disabled:cursor-default disabled:opacity-40";

interface TablePaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

/** Rows-per-page on the left, page numbers on the right. Shared by the admin tables. */
export function TablePagination({ page, totalPages, pageSize, onPage, onPageSize }: Readonly<TablePaginationProps>) {
  const $ui = useAppUiText();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex items-center gap-2 text-sm text-foreground">
        {$ui("Rows per page:")}
        <select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
          className="h-9 w-20 cursor-pointer rounded-lg border border-border bg-background px-3 text-sm"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>{size}</option>
          ))}
        </select>
      </label>
      <nav className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${PAGE_BUTTON} hover:bg-accent`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={$ui("Previous page")}>
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        {getPageItems(page, totalPages).map((item) =>
          typeof item === "number" ? (
            <button
              key={item}
              type="button"
              onClick={() => onPage(item)}
              aria-label={$ui("Page {{value0}}", { value0: item })}
              aria-current={item === page ? "page" : undefined}
              className={`${PAGE_BUTTON} ${item === page ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="inline-flex size-9 items-center justify-center text-muted-foreground">…</span>
          ),
        )}
        <button type="button" className={`${PAGE_BUTTON} hover:bg-accent`} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label={$ui("Next page")}>
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </nav>
    </div>
  );
}
