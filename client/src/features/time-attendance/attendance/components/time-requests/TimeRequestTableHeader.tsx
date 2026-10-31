import { memo } from "react";

interface TimeRequestTableHeaderProps {
  allSelected?: boolean;
  onToggleSelectAll?: () => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const TimeRequestTableHeader = memo(function TimeRequestTableHeader({
  sortField = "date",
  sortOrder = "desc",
  onSort,
}: TimeRequestTableHeaderProps) {
  return (
    <thead>
      <tr className="border-b border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px] font-semibold text-gray-600 dark:text-slate-300 select-none">
        <th className="py-2.5 px-3 text-left w-12 font-semibold">No.</th>
        <th
          onClick={() => onSort?.("employee")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors font-semibold"
          title="Click to sort by employee"
        >
          <span className="inline-flex items-center gap-1">
            Employee
            {sortField === "employee" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th
          onClick={() => onSort?.("date")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors font-semibold"
          title="Click to sort by date"
        >
          <span className="inline-flex items-center gap-1">
            Adjustment Date
            {sortField === "date" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 text-left font-semibold">Remark</th>
        <th
          onClick={() => onSort?.("status")}
          className="py-2.5 px-3 text-left cursor-pointer hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors font-semibold"
          title="Click to sort by status"
        >
          <span className="inline-flex items-center gap-1">
            Status
            {sortField === "status" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-[11px] text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 text-right w-16"></th>
      </tr>
    </thead>
  );
});
