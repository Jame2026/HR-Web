import type { ColumnName } from "../recordAppearance";
import { useRecordColumns } from "../requestAppearance";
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
  const { columnProps, headingText } = useRecordColumns();
  /**
   * Build a keyboard-accessible sort header with its direction exposed through aria-sort.
   */
  const direction = sortOrder === "asc" ? "ascending" : "descending";
  const arrow = sortOrder === "asc" ? "ri-arrow-up-line" : "ri-arrow-down-line";
  const sortable = (field: string, label: ColumnName, width: string, centered = false) => (
    <th {...columnProps(label)} className={`${cell} ${width} ${centered ? "text-center" : ""}`} aria-sort={sortField === field ? direction : "none"}>
      <button type="button" onClick={() => onSort?.(field)} className="inline-flex cursor-pointer items-center gap-1 uppercase tracking-wide transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {headingText(label)}
        <i aria-hidden="true" className={sortField === field ? `${arrow} text-primary` : "ri-arrow-up-down-line"} />
      </button>
    </th>
  );
  return (
    <thead>
      <tr className="border-b border-border bg-card">
        <th {...columnProps("No.")} className={`${cell} w-14`}>{headingText("No.")}</th>
        {sortable("employee", "Employee", "min-w-[200px]")}
        {sortable("date", "Adjustment Date", "min-w-[150px]")}
        <th {...columnProps("Requested Time")} className={`${cell} min-w-[150px]`}>{headingText("Requested Time")}</th>
        <th {...columnProps("Remark")} className={`${cell} min-w-[170px]`}>{headingText("Remark")}</th>
        {sortable("status", "Status", "w-32", true)}
        <th className="w-16 px-2 py-3"><span className="sr-only">{$ui("Actions")}</span></th>
      </tr>
    </thead>
  );
});
