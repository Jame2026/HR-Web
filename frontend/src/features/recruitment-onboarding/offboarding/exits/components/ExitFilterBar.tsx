import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";
import { FilterDropdown, filterTriggerClassName } from "@/shared/components/ui/filter-dropdown";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { filterAttributes } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import { FilterFlyoutMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import "@/features/attendance-scheduling/attendance-logs/components/recordFilters.css";
import { EXIT_TYPE_CONFIG, EXIT_TYPE_ORDER, REASON_TYPE_CONFIG, REASON_TYPE_ORDER } from "../constants";

interface ExitFilterBarProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  filterExitType: string;
  setFilterExitType: (value: string) => void;
  filterReasonType?: string;
  setFilterReasonType?: (value: string) => void;
  filterBranch?: string;
  setFilterBranch?: (value: string) => void;
  filterWorkLocation?: string;
  setFilterWorkLocation?: (value: string) => void;
  filterDivision?: string;
  setFilterDivision?: (value: string) => void;
  filterDept?: string;
  setFilterDept?: (value: string) => void;
  filterRole?: string;
  setFilterRole?: (value: string) => void;
  filterEmployeeType?: string;
  setFilterEmployeeType?: (value: string) => void;
  filterEmployeeLevel?: string;
  setFilterEmployeeLevel?: (value: string) => void;
  branches?: { id: string; name: string }[];
  workSites?: { id: string; name: string; branch_id: string }[];
  divisions?: string[];
  depts?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  showSalary: boolean;
  onToggleSalary: () => void;
  onExportXLSX?: () => void;
  onExportPDF?: () => void;
  exitTypeOptions?: Array<{ id: string; name: string }>;
}

export const ExitFilterBar = memo(function ExitFilterBar({
  searchQuery,
  setSearchQuery,
  filterExitType,
  setFilterExitType,
  filterReasonType = "all",
  setFilterReasonType,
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
  showSalary,
  onToggleSalary,
  onExportXLSX,
  onExportPDF,
  exitTypeOptions = [],
}: ExitFilterBarProps) {
  const $ui = useAppUiText();
  const { filters, hiddenControls } = useContext(StatusPreferences);
  const hideReasonType = Boolean(hiddenControls?.includes("Reason Type"));
  const hideExitType = Boolean(hiddenControls?.includes("Exit Type"));
  const hideShowSalary = Boolean(hiddenControls?.includes("Show Salary"));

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
    searchQuery || filterReasonType !== "all" || filterExitType !== "all" || hasAdvancedFilter,
  );

  const reasonOptions = [
    { value: "all", label: filters?.reasonLabel || $ui("Reason Type") },
    ...REASON_TYPE_ORDER.map((reason) => ({ value: reason, label: REASON_TYPE_CONFIG[reason]?.label || reason })),
  ];

  const exitOptions = [
    { value: "all", label: filters?.typeLabel || $ui("Exit Type") },
    ...(exitTypeOptions.length > 0
      ? exitTypeOptions.map((type) => ({ value: type.name, label: type.name }))
      : EXIT_TYPE_ORDER.map((type) => ({ value: type, label: EXIT_TYPE_CONFIG[type]?.label || type }))),
  ];

  const clearFilters = () => {
    setSearchQuery("");
    setFilterExitType("all");
    setFilterReasonType?.("all");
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
            aria-label={$ui("Search exits")}
            placeholder={filters?.placeholder || $ui("Search exits...")}
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
          />
        </div>

        <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
          {setFilterReasonType && !hideReasonType && (
            <FilterDropdown
              label={filters?.reasonLabel || $ui("Reason Type")}
              value={filterReasonType}
              options={reasonOptions}
              onChange={setFilterReasonType}
            />
          )}
          {!hideExitType && (
            <FilterDropdown
              label={filters?.typeLabel || $ui("Exit Type")}
              value={filterExitType}
              options={exitOptions}
              onChange={setFilterExitType}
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
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" aria-haspopup="menu" className="group h-9 md:h-10">
                  <AppIcon className="ri-download-2-line size-4" />
                  {$ui("Export")}
                  <i className="ri-arrow-down-s-line text-xs transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-40 rounded-md shadow-lg">
                {onExportPDF && (
                  <DropdownMenuItem
                    onSelect={() => onExportPDF()}
                    className="px-3 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <i className="ri-file-pdf-2-line text-sm text-rose-500" aria-hidden="true" />
                    <span>{$ui("PDF (.pdf)")}</span>
                  </DropdownMenuItem>
                )}
                {onExportXLSX && (
                  <DropdownMenuItem
                    onSelect={() => onExportXLSX()}
                    className="px-3 text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <i className="ri-file-excel-2-line text-sm text-emerald-600" aria-hidden="true" />
                    <span>{$ui("Excel (.xlsx)")}</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {!hideShowSalary && (
            <Button type="button" variant="ghost" size="sm" onClick={onToggleSalary} aria-pressed={showSalary} className="h-9 md:h-10">
              <i className={showSalary ? "ri-eye-line text-sm" : "ri-eye-off-line text-sm"} aria-hidden="true" />
              {$ui(showSalary ? "Hide Salary" : "Show Salary")}
            </Button>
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
