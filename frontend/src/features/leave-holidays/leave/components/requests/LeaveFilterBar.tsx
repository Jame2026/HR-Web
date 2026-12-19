import { EmployeeFilterMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import { EMPTY_EMPLOYEE_FILTERS } from "@/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestFilters";
import type { LeaveEmployeeMenu } from "../../hooks/useLeaveFilters";
import { useRecordControls } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, type ReactNode } from "react";
import { STATUS_CONFIG } from "../../constants";
import { LeaveDateRangeFilter } from "./LeaveDateRangeFilter";
import { FilterDropdown, type FilterDropdownOption as FilterOption } from "@/shared/components/ui/filter-dropdown";

interface LeaveFilterBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  employeeMenu: LeaveEmployeeMenu;
  employeeFilter: string;
  setEmployeeFilter: (employeeId: string) => void;
  dateFrom: string;
  dateTo: string;
  setDateRange: (from: string, to: string) => void;
  setPage: (page: number) => void;
  /** Leave types present in the data, resolved against the live type table. */
  leaveTypeOptions?: FilterOption[];
  /** Employees who actually have a request in scope. */
  employeeOptions?: FilterOption[];
  /** Row actions that belong with the filters (currently the Export menu). */
  actionSlot?: ReactNode;
}

export const LeaveFilterBar = memo(function LeaveFilterBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  leaveTypeFilter,
  setLeaveTypeFilter,
  employeeMenu,
  employeeFilter,
  setEmployeeFilter,
  dateFrom,
  dateTo,
  setDateRange,
  setPage,
  leaveTypeOptions: typeOptions,
  employeeOptions,
  actionSlot,
}: Readonly<LeaveFilterBarProps>) {
  const $ui = useAppUiText();
  const { attributes, filters: appearance, hiddenControls } = useRecordControls();

  useEffect(() => {
    if (!hiddenControls) return;
    const date = hiddenControls.includes("Date") && (dateFrom || dateTo);
    const status = hiddenControls.includes("Status") && statusFilter !== "all";
    const type = hiddenControls.includes("Leave Type") && leaveTypeFilter !== "all";
    const employee = hiddenControls.includes("Employee") && employeeFilter !== "all";
    if (date) setDateRange("", "");
    if (status) setStatusFilter("all");
    if (type) setLeaveTypeFilter("all");
    if (employee) setEmployeeFilter("all");
    if (date || status || type || employee) setPage(1);
  }, [hiddenControls, dateFrom, dateTo, statusFilter, leaveTypeFilter, employeeFilter,
    setDateRange, setStatusFilter, setLeaveTypeFilter, setEmployeeFilter, setPage]);

  const hasActiveFilters = Boolean(
    employeeMenu.active || searchQuery || dateFrom || dateTo
    || statusFilter !== "all"
    || leaveTypeFilter !== "all"
    || employeeFilter !== "all"
  );

  const clearFilters = () => {
    employeeMenu.change(EMPTY_EMPLOYEE_FILTERS);
    setSearchQuery("");
    setStatusFilter("all");
    setLeaveTypeFilter("all");
    setEmployeeFilter("all");
    setDateRange("", "");
    setPage(1);
  };

  const statusOptions = [
    { value: "all", label: appearance?.label ?? $ui("All statuses") },
    ...Object.keys(STATUS_CONFIG).map((status) => ({
      value: status,
      label: $ui(STATUS_CONFIG[status].label),
    })),
  ];
  const leaveTypes = [
    { value: "all", label: appearance?.typeLabel ?? $ui("All leave types") },
    ...(typeOptions ?? []),
  ];
  const employees = [
    { value: "all", label: appearance?.employeeLabel ?? $ui("All employees") },
    ...(employeeOptions ?? []),
  ];

  return (
    <div {...attributes} className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
      <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
        <i
          aria-hidden="true"
          className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value);
            setPage(1);
          }}
          aria-label={$ui("Search employee or reason...")}
          placeholder={appearance?.placeholder ?? $ui("Search employee or reason...")}
          className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10"
        />
      </div>

      <div className="record-filter-actions -mx-1 hidden items-center gap-2 overflow-x-auto px-1 pb-1 md:mx-0 md:ml-auto md:flex md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
        {!hiddenControls?.includes("Status") && <FilterDropdown
          label={appearance?.label ?? $ui("Status")}
          value={statusFilter}
          options={statusOptions}
          onChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        />}
        {!hiddenControls?.includes("Date") && <LeaveDateRangeFilter
          emptyLabel={appearance?.dateLabel}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onChange={(from, to) => {
            setDateRange(from, to);
            setPage(1);
          }}
        />}
        {!hiddenControls?.includes("Leave Type") && <FilterDropdown
            label={appearance?.typeLabel ?? $ui("Leave Type")}
            value={leaveTypeFilter}
            options={leaveTypes}
            onChange={(value) => {
              setLeaveTypeFilter(value);
              setPage(1);
            }}
        />}
        {!hiddenControls?.includes("Employee") && <FilterDropdown
          label={appearance?.employeeLabel ?? $ui("Employee")}
          value={employeeFilter}
          options={employees}
          onChange={(value) => {
            setEmployeeFilter(value);
            setPage(1);
          }}
        />}
        <EmployeeFilterMenu
          optionsMap={employeeMenu.options}
          buttonLabel={appearance?.menuLabel ?? "Filters"}
          align="end"
          buttonClassName="h-10 rounded-lg shadow-none"
          onApplyFilters={filters => { employeeMenu.change(filters); setPage(1); }}
          filterBranch={employeeMenu.filters.branch}
          filterWorkLocation={employeeMenu.filters.workLocation}
          filterDivision={employeeMenu.filters.division}
          filterDepartment={employeeMenu.filters.department}
          filterRole={employeeMenu.filters.role}
          filterEmploymentType={employeeMenu.filters.employmentType}
          filterEmployeeLevel={employeeMenu.filters.employeeLevel}
        />
        {actionSlot && <div className="shrink-0">{actionSlot}</div>}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 shrink-0 rounded-full border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:rounded-lg"
          >
            {$ui("Clear filters")}
          </button>
        )}
      </div>
    </div>
  );
});
