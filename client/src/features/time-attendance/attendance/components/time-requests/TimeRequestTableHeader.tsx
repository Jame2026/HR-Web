import { memo } from "react";

interface TimeRequestTableHeaderProps {
  allSelected?: boolean;
  onToggleSelectAll?: () => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const TimeRequestTableHeader = memo(function TimeRequestTableHeader({
  allSelected = false,
  onToggleSelectAll,
  sortField = "date",
  sortOrder = "desc",
  onSort,
}: TimeRequestTableHeaderProps) {
  return (
    <thead>
      <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50/80 dark:bg-slate-900/90 text-xs font-bold text-gray-500 dark:text-slate-400">
        <th className="py-2.5 px-3 w-10 text-center">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleSelectAll}
            className="w-3.5 h-3.5 rounded border-gray-300 dark:border-slate-700 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
          />
        </th>
        <th className="py-2.5 px-2.5 w-12 text-left font-bold text-gray-700 dark:text-slate-200">
          No.
        </th>
        <th
          onClick={() => onSort?.("date")}
          className="py-2.5 px-3 w-[105px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by date"
        >
          <span className="inline-flex items-center gap-1">
            Date
            {sortField === "date" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th
          onClick={() => onSort?.("employee")}
          className="py-2.5 px-3 min-w-[170px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by employee"
        >
          <span className="inline-flex items-center gap-1">
            Employee
            {sortField === "employee" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[120px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            Position
            <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[110px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            Division
            <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[140px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            Department
            <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[180px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            Schedules
            <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[150px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            Clock In-Out
            <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[140px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          Remark / Reason
        </th>
        <th className="py-2.5 px-3 min-w-[130px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap">
          Supervisor
        </th>
        <th
          onClick={() => onSort?.("status")}
          className="py-2.5 px-3 min-w-[100px] text-left font-bold text-gray-700 dark:text-slate-200 whitespace-nowrap cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by status"
        >
          <span className="inline-flex items-center gap-1">
            Status
            {sortField === "status" ? (
              <i
                className={
                  sortOrder === "asc"
                    ? "ri-arrow-up-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                    : "ri-arrow-down-line text-xs text-[#253C7D] dark:text-sky-400 font-bold"
                }
              />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 w-24 text-right font-bold text-gray-700 dark:text-slate-200">
          Action
        </th>
      </tr>
    </thead>
  );
});
