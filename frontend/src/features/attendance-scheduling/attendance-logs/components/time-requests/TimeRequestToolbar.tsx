import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo, useState } from "react";
import type { TimeRequest, WorkLocation } from "../../types";
import { exportTimeRequestsXLSX } from "../../exports";
import { toast } from "@/components/Toast";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
import { FilterFlyoutMenu } from "../filters/FilterFlyoutMenu";
import { TimeRequestListFilters } from "./TimeRequestListFilters";
import { useTimeRequestFilterOptions } from "./useTimeRequestFilterOptions";
import {
  INITIAL_TIME_REQUEST_FILTERS,
  countActiveTimeRequestFilters,
  type TimeRequestListFilterValue,
} from "./timeRequestFilters";

interface TimeRequestToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  requests: TimeRequest[];
  sortedRequests: TimeRequest[];
  listFilters: TimeRequestListFilterValue;
  onFilterChange: (filters: TimeRequestListFilterValue) => void;
  selectedCount: number;
  onBulkDelete: () => void;
  isActioningBulkDelete: boolean;
  canDelete: boolean;
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

export const TimeRequestToolbar = memo(function TimeRequestToolbar({
  searchQuery,
  onSearchChange,
  requests,
  sortedRequests,
  listFilters,
  onFilterChange,
  selectedCount,
  onBulkDelete,
  isActioningBulkDelete,
  canDelete,
  branches,
  workLocations,
  divisions,
  departments,
  positions,
  employeeTypes,
  employeeLevels,
}: TimeRequestToolbarProps) {
  const $ui = useAppUiText();
  const [showFilters, setShowFilters] = useState(false);
  const options = useTimeRequestFilterOptions(requests, {
    branches,
    workLocations,
    divisions,
    departments,
    positions,
    employeeTypes,
    employeeLevels,
  });

  const activeFilterCount = countActiveTimeRequestFilters(listFilters);
  const isFiltered = Boolean(searchQuery) || activeFilterCount > 0;

  const clearFilters = () => {
    onSearchChange("");
    onFilterChange(INITIAL_TIME_REQUEST_FILTERS);
  };

  const handleExport = async () => {
    if (sortedRequests.length === 0) {
      return toast(appUiText("No Data"), appUiText("There are no time requests to export."), "info");
    }
    try {
      await exportTimeRequestsXLSX(sortedRequests);
      toast(appUiText("Export Complete"), appUiText("Time requests report exported to Excel."), "success");
    } catch (err: any) {
      toast(appUiText("Export Failed"), err.message || appUiText("Failed to export time requests."), "error");
    }
  };

  return (
    <section aria-label={$ui("Time Requests")} className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">{$ui("Time Requests")}</h2>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {$ui(sortedRequests.length === 1 ? "{{value0}} request" : "{{value0}} requests", { value0: sortedRequests.length.toLocaleString() })}
        </span>
      </div>

      <FilterToolbar
        className="border-b-0"
        searchValue={searchQuery}
        onSearchChange={onSearchChange}
        searchPlaceholder={$ui("Search employee or reason...")}
        searchAriaLabel={$ui("Search employee or reason...")}
        actions={<>
          <Button
            type="button"
            variant={showFilters ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
            aria-controls="time-request-filters"
          >
            <AppIcon className="ri-filter-3-line size-4" />
            {$ui("Filters")}
            {activeFilterCount > 0 && <span className="rounded bg-primary/10 px-1.5 text-primary tabular-nums">{activeFilterCount}</span>}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExport}>
            <i className="ri-download-line text-sm" aria-hidden="true" />
            {$ui("Export")}
          </Button>
          {selectedCount > 0 && canDelete && (
            <Button type="button" variant="destructive" size="sm" onClick={onBulkDelete} disabled={isActioningBulkDelete}>
              <AppIcon className="ri-delete-bin-6-line size-4" />
              {isActioningBulkDelete
                ? $ui("Deleting...")
                : $ui("Delete ({{value0}})", { value0: selectedCount })}
            </Button>
          )}
        </>}
        quickFilters={<>
          <TimeRequestListFilters
            value={listFilters}
            onChange={onFilterChange}
            statusOptions={options.statusOptions}
          />
          {isFiltered && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
              {$ui("Clear Filters")}
            </Button>
          )}
        </>}
        advancedOpen={showFilters}
        advancedId="time-request-filters"
        advancedFilters={
          <FilterFlyoutMenu
            filterBranch={listFilters.employee?.branch || ""}
            setFilterBranch={(branch) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, branch } })}
            filterWorkLocation={listFilters.employee?.workLocation || "all"}
            setFilterWorkLocation={(workLocation) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, workLocation } })}
            filterDivision={listFilters.employee?.division || "all"}
            setFilterDivision={(division) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, division } })}
            filterDepartment={listFilters.employee?.department || "all"}
            setFilterDepartment={(department) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, department } })}
            filterRole={listFilters.employee?.role || "all"}
            setFilterRole={(role) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, role } })}
            filterEmploymentType={listFilters.employee?.employmentType || "all"}
            setFilterEmploymentType={(employmentType) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, employmentType } })}
            filterEmployeeLevel={listFilters.employee?.employeeLevel || ""}
            setFilterEmployeeLevel={(employeeLevel) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, employeeLevel } })}
            branches={options.branches}
            workLocations={options.workLocations}
            divisions={options.divisions}
            depts={options.departments}
            positions={options.positions}
            employeeTypes={options.employeeTypes}
            employeeLevels={options.employeeLevels}
          />
        }
      />
    </section>
  );
});
