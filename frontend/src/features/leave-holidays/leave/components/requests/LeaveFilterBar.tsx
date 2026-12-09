import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { STATUS_CONFIG } from "../../constants";
import { LeaveExportMenu } from "../LeaveExportMenu";
import { LeaveDateRangeFilter } from "./LeaveDateRangeFilter";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

const filterSelectClassName = "flex h-9 w-[176px] min-w-[176px] shrink-0 cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-[8px] border border-input bg-card px-3 text-left text-xs text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-ring";

interface FilterOption {
  value: string;
  label: string;
  color?: string;
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label || options[0]?.label || "";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} title={selectedLabel} className={filterSelectClassName}>
          <span className="truncate">{selectedLabel}</span>
          <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto rounded-[8px] border-border bg-white p-1 shadow-lg"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="rounded-[4px] text-xs">
              {option.color && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block h-2 w-2 shrink-0 rounded-full align-middle"
                  style={{ backgroundColor: option.color }}
                />
              )}
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface LeaveFilterBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  employeeFilter: string;
  setEmployeeFilter: (employeeId: string) => void;
  dateFrom: string;
  dateTo: string;
  setDateRange: (from: string, to: string) => void;
  buFilter: string;
  setBuFilter: (value: string) => void;
  siteFilter: string;
  setSiteFilter: (value: string) => void;
  divisionFilter: string;
  setDivisionFilter: (value: string) => void;
  positionFilter: string;
  setPositionFilter: (value: string) => void;
  buOptions: string[];
  siteOptions: string[];
  divisions: string[];
  positions: string[];
  setPage: (page: number) => void;
  filteredRequests?: LeaveRequest[];
  selectedRequests?: LeaveRequest[];
  /** Leave types present in the data, resolved against the live type table. */
  leaveTypeOptions?: FilterOption[];
  /** Employees who actually have a request in scope. */
  employeeOptions?: FilterOption[];
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
}

export const LeaveFilterBar = memo(function LeaveFilterBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  leaveTypeFilter,
  setLeaveTypeFilter,
  employeeFilter,
  setEmployeeFilter,
  dateFrom,
  dateTo,
  setDateRange,
  buFilter,
  setBuFilter,
  siteFilter,
  setSiteFilter,
  divisionFilter,
  setDivisionFilter,
  positionFilter,
  setPositionFilter,
  setPage,
  filteredRequests,
  selectedRequests,
  leaveTypeOptions: typeOptions,
  employeeOptions,
  onToast,
}: LeaveFilterBarProps) {
  const $ui = useAppUiText();

  const filterCount = [
    statusFilter !== "all" && statusFilter,
    leaveTypeFilter !== "all" && leaveTypeFilter,
    employeeFilter !== "all" && employeeFilter,
    (dateFrom || dateTo) && `${dateFrom}:${dateTo}`,
    buFilter,
    siteFilter !== "all" && siteFilter,
    divisionFilter,
    positionFilter,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setLeaveTypeFilter("all");
    setEmployeeFilter("all");
    setDateRange("", "");
    setBuFilter("");
    setSiteFilter("all");
    setDivisionFilter("");
    setPositionFilter("");
    setPage(1);
  };

  const resultCount = filteredRequests?.length;
  const hasActiveFilters = filterCount > 0 || Boolean(searchQuery);
  const statusOptions = [
    { value: "all", label: $ui("All Statuses") },
    ...Object.keys(STATUS_CONFIG).map((status) => ({
      value: status,
      label: $ui(STATUS_CONFIG[status].label),
    })),
  ];
  const leaveTypeOptions = [
    { value: "all", label: $ui("All Leave Types") },
    ...(typeOptions ?? []),
  ];
  const employeeFilterOptions = [
    { value: "all", label: $ui("All Employees") },
    ...(employeeOptions ?? []),
  ];

  return (
    <section aria-label={$ui("Leave Requests")} className="hidden md:block rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">{$ui("Leave Requests")}</h2>
        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-7 px-2 text-muted-foreground">
              {$ui("Clear Filters")}
            </Button>
          )}
          {resultCount !== undefined && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {$ui(resultCount === 1 ? "{{value0}} request" : "{{value0}} requests", { value0: resultCount.toLocaleString() })}
            </span>
          )}
        </div>
      </div>
      <FilterToolbar
        className="border-b-0"
        actionsClassName="ml-auto justify-end"
        searchValue={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
        searchPlaceholder={$ui("Search employee or reason...")}
        searchAriaLabel={$ui("Search employee or reason...")}
        actions={
          <>
            <FilterDropdown
              label={$ui("Status")}
              value={statusFilter}
              options={statusOptions}
              onChange={(value) => {
                setStatusFilter(value);
                setPage(1);
              }}
            />
            <LeaveDateRangeFilter
              dateFrom={dateFrom}
              dateTo={dateTo}
              onChange={(from, to) => {
                setDateRange(from, to);
                setPage(1);
              }}
            />
            <FilterDropdown
              label={$ui("Leave Type")}
              value={leaveTypeFilter}
              options={leaveTypeOptions}
              onChange={(value) => {
                setLeaveTypeFilter(value);
                setPage(1);
              }}
            />
            <FilterDropdown
              label={$ui("Employee")}
              value={employeeFilter}
              options={employeeFilterOptions}
              onChange={(value) => {
                setEmployeeFilter(value);
                setPage(1);
              }}
            />
            {filteredRequests && (
              <LeaveExportMenu
                filteredRequests={filteredRequests}
                selectedRequests={selectedRequests}
                onToast={onToast}
              />
            )}
          </>
        }
      />
    </section>
  );
});
