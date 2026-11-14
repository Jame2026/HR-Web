import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface TimeRequestTableHeaderProps {
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const TimeRequestTableHeader = memo(function TimeRequestTableHeader({
  sortField = "date",
  sortOrder = "desc",
  onSort,
}: TimeRequestTableHeaderProps) {
  const $ui = useAppUiText();
  return (
    <thead>
      <tr className="border-b border-border bg-white text-[11px] font-semibold text-foreground select-none">
        <th className="py-2.5 px-3 text-left w-12 font-semibold">{$ui("No.")}</th>
        <th
          onClick={() => onSort?.("employee")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-primary dark:hover:text-sky-400 transition-colors font-semibold"
          title={$ui("Click to sort by employee")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Employee")}{sortField === "employee" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-primary dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-primary dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th
          onClick={() => onSort?.("date")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-primary dark:hover:text-sky-400 transition-colors font-semibold"
          title={$ui("Click to sort by date")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Adjustment Date")}{sortField === "date" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-primary dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-primary dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 text-left font-semibold">{$ui("Remark")}</th>
        <th
          onClick={() => onSort?.("status")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-primary dark:hover:text-sky-400 transition-colors font-semibold"
          title={$ui("Click to sort by status")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Status")}{sortField === "status" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-primary dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-primary dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 text-right w-16"></th>
      </tr>
    </thead>
  );
});
