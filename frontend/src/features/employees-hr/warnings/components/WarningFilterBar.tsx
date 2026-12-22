import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { FilterDropdown, filterTriggerClassName } from "@/shared/components/ui/filter-dropdown";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { filterAttributes } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import { FilterFlyoutMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import "@/features/attendance-scheduling/attendance-logs/components/recordFilters.css";
import { DisciplinaryDateFilter } from "./DisciplinaryDateFilter";
import { useWarningTypeOptions } from "../hooks/useWarningTypeOptions";

interface WarningFilterBarProps {
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  filterType: string;
  setFilterType: (v: string) => void;
  filterStatus: string;
  setFilterStatus: (v: string) => void;
  filterDateOption: string;
  setFilterDateOption: (v: string) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  endDate: string;
  setEndDate: (v: string) => void;
  filterBranch?: string;
  setFilterBranch?: (v: string) => void;
  filterWorkLocation?: string;
  setFilterWorkLocation?: (v: string) => void;
  filterDivision?: string;
  setFilterDivision?: (v: string) => void;
  filterDept?: string;
  setFilterDept?: (v: string) => void;
  filterRole?: string;
  setFilterRole?: (v: string) => void;
  filterEmployeeType?: string;
  setFilterEmployeeType?: (v: string) => void;
  filterEmployeeLevel?: string;
  setFilterEmployeeLevel?: (v: string) => void;
  branches?: { id: string; name: string }[];
  workSites?: { id: string; name: string; branch_id: string }[];
  divisions?: string[];
  depts?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  onExportXLSX?: () => void;
  onExportPDF?: () => void;
}

export const WarningFilterBar = memo(function WarningFilterBar({
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  filterStatus,
  setFilterStatus,
  filterDateOption,
  setFilterDateOption,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  filterBranch = "",
  setFilterBranch = () => {},
  filterWorkLocation = "all",
  setFilterWorkLocation = () => {},
  filterDivision = "",
  setFilterDivision = () => {},
  filterDept = "",
  setFilterDept = () => {},
  filterRole = "",
  setFilterRole = () => {},
  filterEmployeeType = "",
  setFilterEmployeeType = () => {},
  filterEmployeeLevel = "",
  setFilterEmployeeLevel = () => {},
  branches = [],
  workSites = [],
  divisions = [],
  depts = [],
  positions = [],
  employeeTypes = [],
  employeeLevels = [],
  onExportXLSX,
  onExportPDF,
}: WarningFilterBarProps) {
  const $ui = useAppUiText();
  const { options: warningTypeOptions } = useWarningTypeOptions();
  const { filters, hiddenControls } = useContext(StatusPreferences);
  const hideType = Boolean(hiddenControls?.includes("Warning Type"));
  const hideStatus = Boolean(hiddenControls?.includes("Status"));
  const hideDate = Boolean(hiddenControls?.includes("Date"));

  const hasAdvancedFilter = [
    filterBranch && filterBranch !== "all",
    filterWorkLocation && filterWorkLocation !== "all",
    filterDivision && filterDivision !== "all",
    filterDept && filterDept !== "all",
    filterRole && filterRole !== "all",
    filterEmployeeType && filterEmployeeType !== "all",
    filterEmployeeLevel,
  ].some(Boolean);

  const hasFilters = Boolean(
    searchQuery || filterType || filterStatus || filterDateOption !== "all" || hasAdvancedFilter,
  );

  const typeOptions = [
    { value: "", label: filters?.typeLabel || $ui("Warning Type") },
    ...warningTypeOptions.map((option) => ({ value: option, label: option })),
  ];

  const statusOptions = [
    { value: "", label: filters?.statusLabel || $ui("Status") },
    { value: "Recorded", label: $ui("Recorded") },
    { value: "open", label: $ui("Open") },
    { value: "resolved", label: $ui("Resolved") },
  ];

  const clearFilters = () => {
    setSearchQuery("");
    setFilterType("");
    setFilterStatus("");
    setFilterDateOption("all");
    setStartDate("");
    setEndDate("");
    setFilterBranch("");
    setFilterWorkLocation("all");
    setFilterDivision("");
    setFilterDept("");
    setFilterRole("");
    setFilterEmployeeType("");
    setFilterEmployeeLevel("");
  };

  return (
    <div {...filterAttributes(filters)} className="border-b border-border p-4 sm:p-5">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
        <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
          <i
            aria-hidden="true"
            className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground dark:text-slate-300"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            aria-label={$ui("Search warnings")}
            placeholder={filters?.placeholder || $ui("Search warnings...")}
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
          />
        </div>

        <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
          {!hideType && (
            <FilterDropdown
              label={filters?.typeLabel || $ui("Warning Type")}
              value={filterType}
              options={typeOptions}
              onChange={setFilterType}
            />
          )}
          {!hideStatus && (
            <FilterDropdown
              label={filters?.statusLabel || $ui("Status")}
              value={filterStatus}
              options={statusOptions}
              onChange={setFilterStatus}
            />
          )}
          {!hideDate && (
            <DisciplinaryDateFilter
              filterDateOption={filterDateOption}
              setFilterDateOption={setFilterDateOption}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
            />
          )}
          <FilterFlyoutMenu
            buttonLabel={filters?.label || $ui("Filters")}
            buttonClassName={`${filterTriggerClassName} md:min-w-0 shadow-none ${hasAdvancedFilter ? "border-primary text-primary" : ""}`}
            align="end"
            branches={branches}
            workLocations={workSites.map((site) => ({ ...site, is_default: false }))}
            divisions={divisions}
            depts={depts}
            positions={positions}
            employeeTypes={employeeTypes}
            employeeLevels={employeeLevels}
            filterBranch={filterBranch}
            setFilterBranch={setFilterBranch}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={setFilterWorkLocation}
            filterDivision={filterDivision || "all"}
            setFilterDivision={(val) => setFilterDivision(val === "all" ? "" : val)}
            filterDepartment={filterDept || "all"}
            setFilterDepartment={(val) => setFilterDept(val === "all" ? "" : val)}
            filterRole={filterRole || "all"}
            setFilterRole={(val) => setFilterRole(val === "all" ? "" : val)}
            filterEmploymentType={filterEmployeeType || "all"}
            setFilterEmploymentType={(val) => setFilterEmployeeType(val === "all" ? "" : val)}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={setFilterEmployeeLevel}
          />
          {(onExportXLSX || onExportPDF) && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" aria-haspopup="menu" className="group h-9 md:h-10">
                  <AppIcon className="ri-download-2-line size-4" />
                  {$ui("Export")}
                  <i className="ri-arrow-down-s-line text-xs transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={6} className="w-40 rounded-md shadow-lg">
                {onExportPDF && (
                  <DropdownMenuItem onSelect={onExportPDF} className="cursor-pointer gap-2 text-xs">
                    <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                    <span>{$ui("PDF (.pdf)")}</span>
                  </DropdownMenuItem>
                )}
                {onExportXLSX && (
                  <DropdownMenuItem onSelect={onExportXLSX} className="cursor-pointer gap-2 text-xs">
                    <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                    <span>{$ui("Excel (.xlsx)")}</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 shrink-0 rounded-full border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-slate-300 dark:hover:bg-secondary dark:hover:text-white md:h-10 md:rounded-lg"
            >
              {$ui("Clear Filters")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
