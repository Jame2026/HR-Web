import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar } from "@/shared/components/ui/filter-toolbar";
import { MovementsExportMenu } from "./MovementsExportMenu";
import { MovementsDateRangeFilter } from "./filters/MovementsDateRangeFilter";
import { EmployeesContractTypeFilter } from "@/features/employees-hr/employees/components/EmployeesContractTypeFilter";
import { EmployeesJobStatusFilter } from "@/features/employees-hr/employees/components/EmployeesJobStatusFilter";
import { EmployeesFilterDropdown } from "@/features/employees-hr/employees/components/EmployeesFilterDropdown";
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

export const MovementsFilterBar: React.FC<MovementsFilterBarProps> = (props) => {
  const $ui = useAppUiText();
  const [showFilters, setShowFilters] = useState(false);
  const {
    search, onSearchChange, selectedStatus = "", onStatusChange,
    showSalary = false, onToggleSalary, onOpenImport, movements = [],
    filterDateOption = "all", onDateOptionChange = () => {},
    filterContractType = [], onContractTypeChange = () => {},
    filterJobStatus = [], onJobStatusChange = () => {},
    contractTypes = [], jobStatuses = [], filterBranch = "",
    onBranchChange = () => {}, filterWorkLocation = "all",
    onWorkLocationChange = () => {}, filterDivision = "",
    onDivisionChange = () => {}, filterDept = "", onDeptChange = () => {},
    filterRole = "", onRoleChange = () => {}, filterEmployeeType = "",
    onEmployeeTypeChange = () => {}, filterEmployeeLevel = "",
    onEmployeeLevelChange = () => {}, branches = [], workSites = [],
    divisions = [], depts = [], positions = [], employeeTypes = [], employeeLevels = [],
  } = props;

  const filterCount = [
    selectedStatus,
    filterDateOption !== "all" && filterDateOption,
    filterContractType.length > 0,
    filterJobStatus.length > 0,
    filterBranch,
    filterWorkLocation !== "all" && filterWorkLocation,
    filterDivision,
    filterDept,
    filterRole,
    filterEmployeeType,
    filterEmployeeLevel,
  ].filter(Boolean).length;

  const clearFilters = () => {
    onSearchChange("");
    onStatusChange?.("");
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
    <FilterToolbar
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={$ui("Search...")}
      searchAriaLabel={$ui("Search...")}
      actions={<>
          <Button type="button" variant={showFilters ? "secondary" : "outline"} size="sm" onClick={() => setShowFilters((open) => !open)} aria-expanded={showFilters} aria-controls="movement-filters">
            <AppIcon className="ri-filter-3-line size-4" />
            {$ui("Filters")}
            {filterCount > 0 && <span className="rounded bg-primary/10 px-1.5 text-primary tabular-nums">{filterCount}</span>}
          </Button>
          {onOpenImport && <Button type="button" variant="outline" size="sm" onClick={onOpenImport}><AppIcon className="ri-upload-line size-4" />{$ui("Import")}</Button>}
          <MovementsExportMenu movements={movements} />
        </>}
      quickFilters={<>
          <select
            aria-label={$ui("Status")}
            value={selectedStatus}
            onChange={(event) => onStatusChange?.(event.target.value)}
            className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">{$ui("Status")}</option>
            <option value="active">{$ui("Active")}</option>
            <option value="recorded">{$ui("Recorded")}</option>
            <option value="onboarding">{$ui("Onboarding")}</option>
            <option value="on_leave">{$ui("On Leave")}</option>
            <option value="suspended">{$ui("Suspended")}</option>
            <option value="inactive">{$ui("Inactive")}</option>
          </select>
          {onToggleSalary && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={showSalary}
              onClick={onToggleSalary}
            >
              <span>{showSalary ? $ui("Hide Salary") : $ui("Show Salary")}</span>
            </Button>
          )}
          {(filterCount > 0 || search) && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">{$ui("Clear Filters")}</Button>}
        </>}
      advancedOpen={showFilters}
      advancedId="movement-filters"
      advancedFilters={<>
          <EmployeesFilterDropdown
            filterBranch={filterBranch}
            setFilterBranch={onBranchChange}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={onWorkLocationChange}
            filterDivision={filterDivision}
            setFilterDivision={onDivisionChange}
            filterDept={filterDept}
            setFilterDept={onDeptChange}
            filterRole={filterRole}
            setFilterRole={onRoleChange}
            filterEmployeeType={filterEmployeeType}
            setFilterEmployeeType={onEmployeeTypeChange}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={onEmployeeLevelChange}
            branches={branches}
            workSites={workSites}
            divisions={divisions}
            depts={depts}
            positions={positions}
            employeeTypes={employeeTypes}
            employeeLevels={employeeLevels}
          />
          <MovementsDateRangeFilter selectedOption={filterDateOption} onApplyDateFilter={onDateOptionChange} />
          <EmployeesContractTypeFilter selectedContracts={filterContractType} contractTypes={contractTypes} onApplyContractFilter={onContractTypeChange} />
          <EmployeesJobStatusFilter selectedJobStatuses={filterJobStatus} jobStatuses={jobStatuses} onApplyJobStatusFilter={onJobStatusChange} />
        </>}
    />
  );
};
