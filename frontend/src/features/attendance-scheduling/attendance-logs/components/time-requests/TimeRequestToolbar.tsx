import { useRecordControls } from "../requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo } from "react";
import type { TimeRequest, WorkLocation } from "../../types";
import { exportTimeRequestsPDF, exportTimeRequestsXLSX } from "../../exports";
import { toast } from "@/components/Toast";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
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

/**
 * Render request filters and export all matching rows, including those on other pages.
 */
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
  const { attributes, filters: appearance } = useRecordControls();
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

  /**
   * Clear search and restore the default request filters.
   */
  const clearFilters = () => {
    onSearchChange("");
    onFilterChange(INITIAL_TIME_REQUEST_FILTERS);
  };

  /**
   * Export matching requests with feedback; skip empty results.
   */
  const handleExport = async (format: "pdf" | "xlsx") => {
    if (sortedRequests.length === 0) {
      return toast(appUiText("No Data"), appUiText("There are no time requests to export."), "info");
    }
    try {
      if (format === "pdf") {
        const opened = await exportTimeRequestsPDF(sortedRequests);
        if (!opened) {
          toast(appUiText("Export Failed"), appUiText("Please allow pop-ups to export PDF."), "error");
          return;
        }
        toast(appUiText("Export Complete"), appUiText("Time requests PDF opened for printing."), "success");
      } else {
        await exportTimeRequestsXLSX(sortedRequests);
        toast(appUiText("Export Complete"), appUiText("Time requests report exported to Excel."), "success");
      }
    } catch (err: any) {
      toast(appUiText("Export Failed"), err.message || appUiText("Failed to export time requests."), "error");
    }
  };

  return (
    <section {...attributes} aria-label={$ui("Time Requests")} className="border-b border-border p-4">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
        <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
          <i aria-hidden="true" className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground" />
          <input type="search" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)}
            aria-label={$ui("Search employee or reason...")} placeholder={appearance?.placeholder ?? $ui("Search employee or reason...")}
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary md:h-10" />
        </div>
        <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
          <TimeRequestListFilters statusTitle={appearance?.statusLabel} value={listFilters} onChange={onFilterChange} statusOptions={options.statusOptions} />
          <FilterFlyoutMenu
            buttonLabel={appearance?.label ?? "Filters"}
            align="end"
            buttonClassName="h-9 rounded-full shadow-none md:h-10 md:rounded-lg"
            onApplyFilters={(employee) => onFilterChange({ ...listFilters, employee: { ...listFilters.employee, ...employee } })}
            filterBranch={listFilters.employee?.branch || ""}
            filterWorkLocation={listFilters.employee?.workLocation || "all"}
            filterDivision={listFilters.employee?.division || "all"}
            filterDepartment={listFilters.employee?.department || "all"}
            filterRole={listFilters.employee?.role || "all"}
            filterEmploymentType={listFilters.employee?.employmentType || "all"}
            filterEmployeeLevel={listFilters.employee?.employeeLevel || ""}
            branches={options.branches}
            workLocations={options.workLocations}
            divisions={options.divisions}
            depts={options.departments}
            positions={options.positions}
            employeeTypes={options.employeeTypes}
            employeeLevels={options.employeeLevels}
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" aria-haspopup="menu" className="h-9 rounded-full shadow-none md:h-10 md:rounded-lg">
                <i className="ri-download-line text-sm" aria-hidden="true" />{$ui("Export")}
                <i className="ri-arrow-down-s-line text-xs text-muted-foreground" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-lg border-border bg-card p-1 shadow-lg">
              <DropdownMenuItem onSelect={() => void handleExport("pdf")} className="cursor-pointer gap-2 text-xs">
                <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                <span>{$ui("PDF (.pdf)")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void handleExport("xlsx")} className="cursor-pointer gap-2 text-xs">
                <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                <span>{$ui("Excel (.xlsx)")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {selectedCount > 0 && canDelete && (
            <Button type="button" variant="destructive" size="sm" onClick={onBulkDelete} disabled={isActioningBulkDelete}>
              <AppIcon className="ri-delete-bin-6-line size-4" />
              {isActioningBulkDelete ? $ui("Deleting...") : $ui("Delete ({{value0}})", { value0: selectedCount })}
            </Button>
          )}
          {isFiltered && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-10 text-muted-foreground">{$ui("Clear filters")}</Button>}
        </div>
      </div>
    </section>
  );
});
