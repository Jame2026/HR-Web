import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ReportRow } from "../types";
import { useReportViewerPagination } from "../hooks/useReportViewerPagination";
import { ReportCell } from "./ReportCell";
import { Pagination } from "./Pagination";

interface DataTableProps {
  rows: ReportRow[];
  columns: string[];
}

export function DataTable({ rows, columns }: DataTableProps) {
  const $ui = useAppUiText();
  const {
    pageSize,
    setPageSize,
    page,
    setPage,
    inTableSearch,
    setInTableSearch,
    density,
    setDensity,
    displayRows,
    totalPages,
    pagedRows,
    pageStart,
    pageEnd,
    pageWindow,
  } = useReportViewerPagination(rows);

  return (
    <div className="bg-white rounded-2xl border border-border shadow-xs overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-muted border-b border-border">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
            <input
              type="text"
              value={inTableSearch}
              onChange={(e) => setInTableSearch(e.target.value)}
              placeholder={$ui("Instant search in this table...")}
              className="w-full pl-8 pr-7 py-1.5 bg-white border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all shadow-2xs"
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
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto flex-wrap">
          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-border shadow-2xs">
            <button
              onClick={() => setDensity("compact")}
              title={$ui("Compact Density")}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                density === "compact" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="ri-list-check text-xs" />{$ui("Compact")}</button>
            <button
              onClick={() => setDensity("comfortable")}
              title={$ui("Comfortable Density")}
              className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                density === "comfortable" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="ri-layout-row-line text-xs" />{$ui("Roomy")}</button>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className="hidden md:inline text-muted-foreground font-medium">{$ui("Show:")}</span>
            {[10, 25, 50, "all"].map((s) => (
              <button
                key={String(s)}
                onClick={() => { setPageSize(s as any); setPage(1); }}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border ${
                  pageSize === s
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-white text-foreground border-border hover:bg-accent"
                }`}
              >
                {s === "all" ? $ui("All") : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {displayRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <i className="ri-file-search-line text-4xl mb-2 text-gray-300" />
          <p className="text-sm font-semibold text-foreground">{$ui("No records found")}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Try clearing your filters or search terms")}</p>
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[680px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-muted border-b border-border shadow-2xs">
              <tr>
                <th className="px-3.5 py-2.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider w-10 text-center">
                  #
                </th>
                {columns.map((col) => {
                  const isDelCol = col.includes("Deleted");
                  return (
                    <th
                      key={col}
                      className={`px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                        isDelCol ? "text-rose-700 bg-rose-50/60" : "text-foreground"
                      }`}
                    >
                      {col}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pagedRows.map((row, i) => {
                const isRowDeleted = Boolean((row as any).deleted_at || (row as any).status === "deleted");
                const rowIndex = pageStart + i;

                return (
                  <tr
                    key={i}
                    className={`transition-colors group ${
                      isRowDeleted
                        ? "bg-rose-50/20 hover:bg-rose-50/40"
                        : i % 2 === 0
                          ? "bg-white hover:bg-accent"
                          : "bg-[#FAFAFA] hover:bg-accent"
                    }`}
                  >
                    <td className={`px-3.5 text-center text-xs font-mono text-muted-foreground group-hover:text-foreground ${
                      density === "compact" ? "py-2" : "py-3"
                    }`}>
                      {rowIndex}
                    </td>
                    {columns.map((col) => (
                      <td
                        key={col}
                        className={`px-3.5 text-xs text-foreground whitespace-nowrap ${
                          density === "compact" ? "py-2" : "py-3"
                        }`}
                      >
                        <ReportCell col={col} row={row} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {displayRows.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-2.5 bg-muted border-t border-border text-xs">
          <div className="flex items-center gap-2 text-muted-foreground font-medium">
            <span>{$ui("Showing")}<span className="font-bold text-foreground">{pageStart}</span>–<span className="font-bold text-foreground">{pageEnd}</span>{" "}{$ui("of")}{" "}<span className="font-bold text-foreground">{displayRows.length}</span>{$ui("records")}</span>
            {inTableSearch && (
              <span className="text-amber-600 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 text-[11px]">{$ui("Filtered from")}{rows.length}{$ui("total")}</span>
            )}
          </div>

          <Pagination
            safePage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            pageWindow={pageWindow}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
