import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useContext } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterDropdown, filterTriggerClassName } from "@/shared/components/ui/filter-dropdown";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { filterAttributes } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import { FilterFlyoutMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import "@/features/attendance-scheduling/attendance-logs/components/recordFilters.css";
import { MovementsExportMenu } from "./MovementsExportMenu";
import type { EmployeeMovement } from "../types";
import type { Branch } from "@/features/employees-hr/employees/types";

interface MovementsFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedStatus?: string;
  onStatusChange?: (val: string) => void;
  showSalary?: boolean;
  onToggleSalary?: () => void;
  onOpenImport?: () => void;
  showExport?: boolean;
  showFilterControls?: boolean;
  movements?: EmployeeMovement[];
  filterDateOption?: string;
  onDateOptionChange?: (val: string) => void;
  filterContractType?: string[];
  onContractTypeChange?: (val: string[]) => void;
  filterJobStatus?: string[];
  onJobStatusChange?: (val: string[]) => void;
  contractTypes?: string[];
  jobStatuses?: string[];
  filterBranch?: string;
  onBranchChange?: (val: string) => void;
  filterWorkLocation?: string;
  onWorkLocationChange?: (val: string) => void;
  filterDivision?: string;
  onDivisionChange?: (val: string) => void;
  filterDept?: string;
  onDeptChange?: (val: string) => void;
  filterRole?: string;
  onRoleChange?: (val: string) => void;
  filterEmployeeType?: string;
  onEmployeeTypeChange?: (val: string) => void;
  filterEmployeeLevel?: string;
  onEmployeeLevelChange?: (val: string) => void;
  branches?: Branch[];
  workSites?: { id: string; name: string; branch_id: string }[];
  divisions?: string[];
  depts?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
}

export const MovementsFilterBar: React.FC<MovementsFilterBarProps> = ({
  search, onSearchChange, selectedStatus = "", onStatusChange = () => {},
  showSalary = false, onToggleSalary, onOpenImport, showExport = true, showFilterControls = true, movements = [],
  filterDateOption = "all", onDateOptionChange = () => {},
  filterContractType = [], onContractTypeChange = () => {},
  filterJobStatus = [], onJobStatusChange = () => {},
  filterBranch = "", onBranchChange = () => {}, filterWorkLocation = "all",
  onWorkLocationChange = () => {}, filterDivision = "",
  onDivisionChange = () => {}, filterDept = "", onDeptChange = () => {},
  filterRole = "", onRoleChange = () => {}, filterEmployeeType = "",
  onEmployeeTypeChange = () => {}, filterEmployeeLevel = "",
  onEmployeeLevelChange = () => {}, branches = [], workSites = [],
  divisions = [], depts = [], positions = [], employeeTypes = [], employeeLevels = [],
}) => {
  const $ui = useAppUiText();
  const { filters, hiddenControls } = useContext(StatusPreferences);
  const hideStatus = Boolean(hiddenControls?.includes("Status"));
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

  const isFiltered = Boolean(
    search
    || selectedStatus
    || hasAdvancedFilter
    || filterDateOption !== "all"
    || filterContractType.length > 0
    || filterJobStatus.length > 0,
  );

  const statusOptions = [
    { value: "", label: filters?.statusLabel || $ui("All Statuses") },
    { value: "active", label: $ui("Active") },
    { value: "recorded", label: $ui("Recorded") },
    { value: "onboarding", label: $ui("Onboarding") },
    { value: "on_leave", label: $ui("On Leave") },
    { value: "suspended", label: $ui("Suspended") },
    { value: "inactive", label: $ui("Inactive") },
  ];

  const clearFilters = () => {
    onSearchChange("");
    onStatusChange("");
    onDateOptionChange("all");
    onContractTypeChange([]);
    onJobStatusChange([]);
    onBranchChange("");
    onWorkLocationChange("all");
    onDivisionChange("");
    onDeptChange("");
    onRoleChange("");
    onEmployeeTypeChange("");
    onEmployeeLevelChange("");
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
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            aria-label={$ui("Search...")}
            placeholder={filters?.placeholder || $ui("Search...")}
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
          />
        </div>

        <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
          {showFilterControls && !hideStatus && (
            <FilterDropdown
              label={filters?.statusLabel || $ui("Status")}
              value={selectedStatus}
              options={statusOptions}
              onChange={onStatusChange}
            />
          )}
          {showFilterControls && <FilterFlyoutMenu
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
            setFilterBranch={onBranchChange}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={onWorkLocationChange}
            filterDivision={filterDivision || "all"}
            setFilterDivision={(val) => onDivisionChange(val === "all" ? "" : val)}
            filterDepartment={filterDept || "all"}
            setFilterDepartment={(val) => onDeptChange(val === "all" ? "" : val)}
            filterRole={filterRole || "all"}
            setFilterRole={(val) => onRoleChange(val === "all" ? "" : val)}
            filterEmploymentType={filterEmployeeType || "all"}
            setFilterEmploymentType={(val) => onEmployeeTypeChange(val === "all" ? "" : val)}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={onEmployeeLevelChange}
          />}
          {onOpenImport && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenImport} className="h-9 md:h-10">
              <AppIcon className="ri-upload-line size-4" />{$ui("Import")}
            </Button>
          )}
          {showExport && <MovementsExportMenu movements={movements} />}
          {onToggleSalary && !hideShowSalary && (
            <Button type="button" variant="ghost" size="sm" aria-pressed={showSalary} onClick={onToggleSalary} className="h-9 md:h-10">
              <span>{showSalary ? $ui("Hide Salary") : $ui("Show Salary")}</span>
            </Button>
          )}
          {isFiltered && (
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
};
