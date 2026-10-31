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
      <tr className="border-b border-gray-100 dark:border-slate-800 bg-gray-50/75 dark:bg-slate-800/50 text-[11px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
        <th className="py-3 px-3 text-center w-12">NO.</th>
        <th
          onClick={() => onSort?.("employee")}
          className="py-3 px-4 text-left cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by employee"
        >
          <span className="inline-flex items-center gap-1">
            EMPLOYEE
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
        <th
          onClick={() => onSort?.("date")}
          className="py-3 px-4 text-left cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by date"
        >
          <span className="inline-flex items-center gap-1">
            ADJUSTMENT DATE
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
        <th className="py-3 px-4 text-left">REQUESTED PUNCH</th>
        <th className="py-3 px-4 text-left">REMARK / REASON</th>
        <th className="py-3 px-4 text-left">SUPERVISOR (APPROVER)</th>
        <th
          onClick={() => onSort?.("status")}
          className="py-3 px-3 text-center cursor-pointer select-none hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors"
          title="Click to sort by status"
        >
          <span className="inline-flex items-center justify-center gap-1">
            STATUS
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
        <th className="py-3 px-4 text-right">ACTION</th>
      </tr>
    </thead>
  );
});
