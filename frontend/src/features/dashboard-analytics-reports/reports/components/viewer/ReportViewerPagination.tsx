import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface ReportViewerPaginationProps {
  pageStart: number;
  pageEnd: number;
  totalDisplayRows: number;
  page: number;
  totalPages: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  pageWindow: (number | "...")[];
}

export const ReportViewerPagination = memo(function ReportViewerPagination({
  pageStart,
  pageEnd,
  totalDisplayRows,
  page,
  totalPages,
  setPage,
  pageWindow,
}: ReportViewerPaginationProps) {
  const $ui = useAppUiText();
  if (totalPages <= 1 && totalDisplayRows <= 25) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted text-xs text-muted-foreground">
      <div>{$ui("Showing")}<span className="font-bold text-foreground">{pageStart}</span>{" "}{$ui("to")}{" "}
        <span className="font-bold text-foreground">{pageEnd}</span>{" "}{$ui("of")}{" "}
        <span className="font-bold text-foreground">{totalDisplayRows}</span>{$ui("records")}</div>

      <div className="flex items-center gap-1.5 self-center">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1}
          className="px-2.5 py-1 rounded-lg border border-border bg-white font-semibold text-foreground hover:bg-accent disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >{$ui("Previous")}</button>

        {pageWindow.map((item, idx) =>
          item === "..." ? (
            <span key={`dots-${idx}`} className="px-1 text-muted-foreground font-bold">{$ui("&hellip;")}</span>
          ) : (
            <button
              key={`page-${item}`}
              onClick={() => setPage(item as number)}
              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                page === item
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "border border-border bg-white text-foreground hover:bg-accent"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          disabled={page >= totalPages}
          className="px-2.5 py-1 rounded-lg border border-border bg-white font-semibold text-foreground hover:bg-accent disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
        >{$ui("Next")}</button>
      </div>
    </div>
  );
});
