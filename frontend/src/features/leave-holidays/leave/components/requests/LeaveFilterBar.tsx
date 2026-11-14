import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG, STATUS_CONFIG } from "../../constants";
import { LeaveExportMenu } from "../LeaveExportMenu";

interface LeaveFilterBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (dept: string) => void;
  departments: string[];
  pageSize: number;
  setPageSize: (size: number) => void;
  setPage: (page: number) => void;
  filteredRequests?: LeaveRequest[];
  selectedRequests?: LeaveRequest[];
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
}

export const LeaveFilterBar = memo(function LeaveFilterBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  leaveTypeFilter,
  setLeaveTypeFilter,
  departmentFilter,
  setDepartmentFilter,
  departments,
  pageSize: _pageSize,
  setPageSize: _setPageSize,
  setPage,
  filteredRequests,
  selectedRequests,
  onToast,
}: LeaveFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex bg-white rounded-xl border border-border p-2 sm:p-2.5 shadow-2xs flex-col md:flex-row md:items-center justify-between gap-2">
      {/* Search Input */}
      <div className="relative w-full md:max-w-xs">
        <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setPage(1);
          }}
          placeholder={$ui("Search employee or reason...")}
          className="w-full bg-muted hover:bg-accent focus:bg-white border border-border focus:border-primary rounded-lg pl-7 pr-7 py-1.5 text-xs text-foreground placeholder-slate-400 transition-colors focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setPage(1);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>

      {/* Filter Selects */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Leave Type */}
        <div className="relative flex-1 sm:flex-initial">
          <select
            value={leaveTypeFilter}
            onChange={(e) => {
              setLeaveTypeFilter(e.target.value);
              setPage(1);
            }}
            className="w-full appearance-none px-3 py-1.5 pr-7 rounded-lg border border-border hover:border-input bg-white text-foreground text-xs font-medium focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            <option value="all">{$ui("All Leave Types")}</option>
            {Object.keys(LEAVE_TYPE_CONFIG).map((t) => (
              <option key={t} value={t}>
                {$ui(LEAVE_TYPE_CONFIG[t].label)}
              </option>
            ))}
          </select>
          <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
        </div>

        {/* Department */}
        <div className="relative flex-1 sm:flex-initial">
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="w-full appearance-none px-3 py-1.5 pr-7 rounded-lg border border-border hover:border-input bg-white text-foreground text-xs font-medium focus:outline-none focus:border-primary cursor-pointer transition-colors max-w-[140px] truncate"
          >
            <option value="all">{$ui("All Departments")}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
        </div>

        {/* Status */}
        <div className="relative flex-1 sm:flex-initial">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full appearance-none px-3 py-1.5 pr-7 rounded-lg border border-border hover:border-input bg-white text-foreground text-xs font-medium focus:outline-none focus:border-primary cursor-pointer transition-colors"
          >
            <option value="all">{$ui("All Statuses")}</option>
            {Object.keys(STATUS_CONFIG).map((s) => (
              <option key={s} value={s}>
                {$ui(STATUS_CONFIG[s].label)}
              </option>
            ))}
          </select>
          <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
        </div>

        {/* Export Action */}
        {filteredRequests && (
          <LeaveExportMenu
            filteredRequests={filteredRequests}
            selectedRequests={selectedRequests}
            onToast={onToast}
            size="compact"
          />
        )}
      </div>
    </div>
  );
});
