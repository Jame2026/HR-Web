import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { DatePreset, WorkLocation, AttendanceRecord, EmployeeSummaryItem } from "../types";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";
import { AttendanceDateRangePicker } from "./AttendanceDateRangePicker";
import { AttendanceExportMenu } from "./AttendanceExportMenu";
import { FilterFlyoutMenu } from "./filters/FilterFlyoutMenu";
import { STATUS_CONFIG } from "../constants";

interface AttendanceControlBarProps {
  filteredRecordsCount: number;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterDatePreset: DatePreset;
  setFilterDatePreset: (preset: DatePreset) => void;
  singleDate: string; setSingleDate: (date: string) => void;
  fromDate: string; setFromDate: (date: string) => void;
  toDate: string; setToDate: (date: string) => void;
  divisions?: string[]; filterDivision?: string; setFilterDivision?: (div: string) => void;
  departments: string[]; filterDepartment: string; setFilterDepartment: (dept: string) => void;
  roles?: string[]; filterRole?: string; setFilterRole?: (role: string) => void;
  employmentTypes?: string[]; filterEmploymentType?: string; setFilterEmploymentType?: (type: string) => void;
  employeeLevels?: string[]; filterEmployeeLevel?: string; setFilterEmployeeLevel?: (level: string) => void;
  filterStatus: string; setFilterStatus: (status: string) => void;
  workLocations: WorkLocation[];
  branches?: { id: string; name: string }[];
  filterBranch?: string; setFilterBranch?: (branch: string) => void;
  filterWorkLocation: string; setFilterWorkLocation: (id: string) => void;
  todayYMD: string;
  records?: AttendanceRecord[];
  summaries?: EmployeeSummaryItem[];
  isFourPunchMode?: boolean;
  shifts?: any[];
}

export const AttendanceControlBar = memo(function AttendanceControlBar({
  filteredRecordsCount, searchQuery, setSearchQuery, filterDatePreset, setFilterDatePreset,
  singleDate, setSingleDate, fromDate, setFromDate, toDate, setToDate,
  divisions = [], filterDivision = "all", setFilterDivision,
  departments, filterDepartment, setFilterDepartment, roles = [], filterRole = "all", setFilterRole,
  employmentTypes = [], filterEmploymentType = "all", setFilterEmploymentType,
  employeeLevels = [], filterEmployeeLevel = "", setFilterEmployeeLevel,
  filterStatus, setFilterStatus, workLocations, branches = [],
  filterBranch = "", setFilterBranch,
  filterWorkLocation, setFilterWorkLocation,
  todayYMD,
  records = [],
  summaries = [],
  isFourPunchMode = false,
  shifts = [],
}: AttendanceControlBarProps) {
  const $ui = useAppUiText();
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount = [
    filterBranch && filterBranch !== "all",
    filterDivision && filterDivision !== "all",
    filterDepartment && filterDepartment !== "all",
    filterRole && filterRole !== "all",
    filterEmploymentType && filterEmploymentType !== "all",
    filterEmployeeLevel,
    filterWorkLocation && filterWorkLocation !== "all",
    filterDatePreset && filterDatePreset !== "today",
  ].filter(Boolean).length;

  const isFiltered = Boolean(searchQuery) || activeFilterCount > 0;

  const handleResetFilters = () => {
    setSearchQuery(""); setFilterBranch?.(""); setFilterDivision?.("all"); setFilterDepartment("all"); setFilterRole?.("all");
    setFilterEmploymentType?.("all"); setFilterEmployeeLevel?.(""); setFilterStatus("all");
    setFilterWorkLocation("all"); setFilterDatePreset("today"); setFromDate(""); setToDate(""); setSingleDate(todayYMD);
    if (typeof window !== "undefined") {
      localStorage.removeItem("hrm_attendance_filters_v3");
    }
  };

  return (
    <section aria-label={$ui("Attendance Records")} className="mb-4 rounded-xl border border-border bg-card shadow-sm max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none">
      <div className="hidden flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:flex sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">{$ui("Attendance Records")}</h2>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {$ui(filteredRecordsCount === 1 ? "{{value0}} record" : "{{value0}} records", { value0: filteredRecordsCount.toLocaleString() })}
        </span>
      </div>

      <FilterToolbar
        className="border-b-0 max-sm:rounded-2xl max-sm:border max-sm:border-border max-sm:bg-card max-sm:p-3 max-sm:[&_input]:h-11 max-sm:[&_input]:rounded-xl max-sm:[&_input]:bg-white max-sm:[&>[data-ui=filter-toolbar-advanced]]:hidden"
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={$ui("Search name, notes")}
        searchAriaLabel={$ui("Search name, notes")}
        actions={<div className="hidden flex-wrap items-center gap-2 sm:flex">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
            aria-controls="attendance-records-filters"
          >
            <AppIcon className="ri-filter-3-line size-4" />
            {$ui("Filters")}
            {activeFilterCount > 0 && <span className="rounded bg-primary/10 px-1.5 text-primary tabular-nums">{activeFilterCount}</span>}
          </Button>
          <AttendanceExportMenu
            activeTab="records"
            records={records}
            summaries={summaries}
            isFourPunchMode={isFourPunchMode}
            shifts={shifts}
          />
        </div>}
        quickFilters={<div className="hidden flex-wrap items-center gap-2 text-xs sm:flex">
          <select
            aria-label={$ui("Status")}
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            className={filterSelectClassName}
          >
            <option value="all">{$ui("All Statuses")}</option>
            {Object.entries(STATUS_CONFIG).map(([key, status]) => (
              <option key={key} value={key}>{$ui(status.label)}</option>
            ))}
          </select>

          <AttendanceDateRangePicker
            filterDatePreset={filterDatePreset}
            setFilterDatePreset={setFilterDatePreset}
            singleDate={singleDate}
            setSingleDate={setSingleDate}
            fromDate={fromDate}
            setFromDate={setFromDate}
            toDate={toDate}
            setToDate={setToDate}
            todayYMD={todayYMD}
          />

          {isFiltered && (
            <Button type="button" variant="ghost" size="sm" onClick={handleResetFilters} className="text-muted-foreground">
              {$ui("Clear Filters")}
            </Button>
          )}
        </div>}
        advancedOpen={showFilters}
        advancedId="attendance-records-filters"
        advancedFilters={
          <FilterFlyoutMenu
            branches={branches}
            workLocations={workLocations}
            divisions={divisions}
            depts={departments}
            positions={roles}
            employeeTypes={employmentTypes}
            employeeLevels={employeeLevels}
            filterBranch={filterBranch}
            setFilterBranch={setFilterBranch}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={setFilterWorkLocation}
            filterDivision={filterDivision}
            setFilterDivision={setFilterDivision}
            filterDepartment={filterDepartment}
            setFilterDepartment={setFilterDepartment}
            filterRole={filterRole}
            setFilterRole={setFilterRole}
            filterEmploymentType={filterEmploymentType}
            setFilterEmploymentType={setFilterEmploymentType}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={setFilterEmployeeLevel}
          />
        }
      />
    </section>
  );
});
