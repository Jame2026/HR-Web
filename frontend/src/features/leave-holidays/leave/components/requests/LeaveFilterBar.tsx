import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ReactNode } from "react";
import { STATUS_CONFIG } from "../../constants";
import { LeaveDateRangeFilter } from "./LeaveDateRangeFilter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

interface FilterOption {
  value: string;
  label: string;
  color?: string;
}

const triggerClass =
  "flex h-9 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10 md:min-w-[140px] md:rounded-lg md:text-[13px]";

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}>) {
  const selectedLabel = options.find((option) => option.value === value)?.label || options[0]?.label || "";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} title={selectedLabel} className={triggerClass}>
          <span className="max-w-[160px] truncate">{selectedLabel}</span>
          <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] min-w-[180px] overflow-y-auto rounded-lg border-border bg-card p-1 shadow-lg"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="rounded-[4px] text-xs">
              {option.color && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block h-2 w-2 shrink-0 rounded-[2px] align-middle"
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

  const hasActiveFilters = Boolean(
    searchQuery || dateFrom || dateTo
    || statusFilter !== "all"
    || leaveTypeFilter !== "all"
    || employeeFilter !== "all"
  );

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setLeaveTypeFilter("all");
    setEmployeeFilter("all");
    setDateRange("", "");
    setPage(1);
  };

  const statusOptions = [
    { value: "all", label: $ui("All statuses") },
    ...Object.keys(STATUS_CONFIG).map((status) => ({
      value: status,
      label: $ui(STATUS_CONFIG[status].label),
    })),
  ];
  const leaveTypes = [
    { value: "all", label: $ui("All leave types") },
    ...(typeOptions ?? []),
  ];
  const employees = [
    { value: "all", label: $ui("All employees") },
    ...(employeeOptions ?? []),
  ];

  return (
    <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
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
          placeholder={$ui("Search employee or reason...")}
          className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10"
        />
      </div>

      <div className="-mx-1 hidden items-center gap-2 overflow-x-auto px-1 pb-1 md:mx-0 md:ml-auto md:flex md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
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
        <div className="hidden md:block">
          <FilterDropdown
            label={$ui("Leave Type")}
            value={leaveTypeFilter}
            options={leaveTypes}
            onChange={(value) => {
              setLeaveTypeFilter(value);
              setPage(1);
            }}
          />
        </div>
        <FilterDropdown
          label={$ui("Employee")}
          value={employeeFilter}
          options={employees}
          onChange={(value) => {
            setEmployeeFilter(value);
            setPage(1);
          }}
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
