import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface TimeRequestTableHeaderProps {
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

const cell = "whitespace-nowrap px-3.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

/**
 * Render request columns and accessible employee, date, and status sort controls.
 */
export const TimeRequestTableHeader = memo(function TimeRequestTableHeader({ sortField = "date", sortOrder = "desc", onSort }: TimeRequestTableHeaderProps) {
  const $ui = useUiText();
  /**
   * Build a keyboard-accessible sort header with its direction exposed through aria-sort.
   */
  const sortable = (field: string, label: string, width: string, centered = false) => (
    <th className={`${cell} ${width} ${centered ? "text-center" : ""}`} aria-sort={sortField === field ? sortOrder === "asc" ? "ascending" : "descending" : "none"}>
      <button type="button" onClick={() => onSort?.(field)} className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wide transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {$ui(label)}
        <i aria-hidden="true" className={sortField === field ? `${sortOrder === "asc" ? "ri-arrow-up-line" : "ri-arrow-down-line"} text-primary` : "ri-arrow-up-down-line"} />
      </button>
    </th>
  );
  return (
    <thead>
      <tr className="border-b border-border bg-card">
        <th className={`${cell} w-14`}>{$ui("No.")}</th>
        {sortable("employee", "Employee", "min-w-[200px]")}
        {sortable("date", "Adjustment Date", "min-w-[150px]")}
        <th className={`${cell} min-w-[150px]`}>{$ui("Requested Time")}</th>
        <th className={`${cell} min-w-[200px]`}>{$ui("Reason")}</th>
        <th className={`${cell} min-w-[170px]`}>{$ui("Remark")}</th>
        {sortable("status", "Status", "w-32", true)}
        <th className="w-16 px-2 py-3"><span className="sr-only">{$ui("Actions")}</span></th>
      </tr>
    </thead>
  );
});
