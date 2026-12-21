import { useRecordControls } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionDateRange } from "../types";
import { MISSION_STATUS_LABELS } from "../constants";
import { LeaveDateRangeFilter } from "@/features/leave-holidays/leave/components/requests/LeaveDateRangeFilter";
import { FilterFlyoutMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import { EMPTY_EMPLOYEE_FILTERS, countActiveEmployeeFilters, type EmployeeFilters } from "../utils/missionEmployeeFilters";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

export interface MissionsFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedType: string;
  onTypeChange: (val: string) => void;
  missionTypes: string[];
  selectedStatus: string;
  onStatusChange: (val: string) => void;
  /** BU, Site, Division, Department, Position, Employee Type and Employee Level (the Filters menu, as on Time Request). */
  employeeFilters: EmployeeFilters;
  onEmployeeFiltersChange: (filters: EmployeeFilters) => void;
  dateRange: MissionDateRange;
  onDateRangeChange: (preset: string, start?: string, end?: string, label?: string) => void;
  onExportExcel: () => void;
  onExportPDF: () => void;
}

type FilterOption = { value: string; label: string };

/** Same trigger look as the Leave requests filters. */
const triggerClass =
  "flex h-10 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-[13px] font-medium text-foreground transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-w-[140px]";

/** Value used by the type filter for "every type" (the data hook treats an empty type as no filter). */
const ALL_TYPES = "__all__";

function FilterDropdown({ label, value, options, onChange, showLabelWhenAll = false }: Readonly<{
  label: string; value: string; options: FilterOption[]; onChange: (value: string) => void;
  /** Show the filter's name (e.g. "Status") on the button while the first, "all" option is chosen. */
  showLabelWhenAll?: boolean;
}>) {
  const isAll = value === options[0]?.value;
  const selectedLabel = showLabelWhenAll && isAll
    ? label
    : options.find((option) => option.value === value)?.label || options[0]?.label || "";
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
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Search on the left; dates, status, type, the employee Filters menu and export on the right, like Time Request. */
export const MissionsFilterBar: React.FC<MissionsFilterBarProps> = ({
  search,
  onSearchChange,
  selectedType,
  onTypeChange,
  missionTypes,
  selectedStatus,
  onStatusChange,
  employeeFilters,
  onEmployeeFiltersChange,
  dateRange,
  onDateRangeChange,
  onExportExcel,
  onExportPDF,
}) => {
  const $ui = useAppUiText();
  const { attributes, filters: appearance, hiddenControls } = useRecordControls();
  React.useEffect(() => {
    if (!hiddenControls) return;
    if (hiddenControls.includes("Date") && (dateRange.start || dateRange.end)) onDateRangeChange("all");
    if (hiddenControls.includes("Status") && selectedStatus !== "all") onStatusChange("all");
    if (hiddenControls.includes("Mission Type") && selectedType) onTypeChange("");
  }, [hiddenControls, dateRange, selectedStatus, selectedType, onDateRangeChange, onStatusChange, onTypeChange]);

  const hasActiveFilters = Boolean(
    search || selectedType || selectedStatus !== "all" || dateRange.start || dateRange.end
      || countActiveEmployeeFilters(employeeFilters) > 0,
  );
  const clearFilters = () => {
    onSearchChange("");
    onTypeChange("");
    onStatusChange("all");
    onDateRangeChange("all");
    onEmployeeFiltersChange(EMPTY_EMPLOYEE_FILTERS);
  };

  const statusOptions = [
    { value: "all", label: $ui("All statuses") },
    ...Object.entries(MISSION_STATUS_LABELS).map(([value, label]) => ({ value, label: $ui(label) })),
  ];
  const typeOptions = [
    { value: ALL_TYPES, label: appearance?.typeLabel ?? $ui("All mission types") },
    ...missionTypes.map((type) => ({ value: type, label: type })),
  ];

  return (
    <div {...attributes} className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
      <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
        <i aria-hidden="true" className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          aria-label={$ui("Search employee or subject...")}
          placeholder={appearance?.placeholder ?? $ui("Search employee or subject...")}
          className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      </div>

      <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
        {!hiddenControls?.includes("Date") && <LeaveDateRangeFilter
          emptyLabel={appearance?.dateLabel}
          dateFrom={dateRange.start}
          dateTo={dateRange.end}
          onChange={(from, to) => (from || to ? onDateRangeChange("custom", from || to, to || from) : onDateRangeChange("all"))}
        />}
        {!hiddenControls?.includes("Status") && <FilterDropdown
          label={appearance?.statusLabel ?? $ui("Status")}
          value={selectedStatus} options={statusOptions} onChange={onStatusChange} showLabelWhenAll
        />}
        {!hiddenControls?.includes("Mission Type") && <FilterDropdown
          label={appearance?.typeLabel ?? $ui("Mission Type")}
          value={selectedType || ALL_TYPES}
          options={typeOptions}
          onChange={(value) => onTypeChange(value === ALL_TYPES ? "" : value)}
        />}
        <FilterFlyoutMenu
          buttonLabel={appearance?.label ?? "Filters"}
          align="end"
          buttonClassName="h-10 rounded-lg shadow-none"
          onApplyFilters={(filters) => onEmployeeFiltersChange({ ...employeeFilters, ...filters })}
          filterBranch={employeeFilters.branch || ""}
          filterWorkLocation={employeeFilters.workLocation || "all"}
          filterDivision={employeeFilters.division || "all"}
          filterDepartment={employeeFilters.department || "all"}
          filterRole={employeeFilters.role || "all"}
          filterEmploymentType={employeeFilters.employmentType || "all"}
          filterEmployeeLevel={employeeFilters.employeeLevel || ""}
        />
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-haspopup="menu" className="flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-[13px] font-medium text-foreground transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <i className="ri-download-2-line text-muted-foreground" aria-hidden="true" />
              {$ui("Export")}
              <i className="ri-arrow-down-s-line text-xs text-muted-foreground" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 rounded-lg border-border bg-card p-1 shadow-lg">
            <DropdownMenuItem onSelect={onExportPDF} className="cursor-pointer gap-2 text-xs">
              <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
              <span>{$ui("PDF (.pdf)")}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onExportExcel} className="cursor-pointer gap-2 text-xs">
              <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
              <span>{$ui("Excel (.xlsx)")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="h-10 shrink-0 rounded-lg border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {$ui("Clear filters")}
          </button>
        )}
      </div>
    </div>
  );
};
