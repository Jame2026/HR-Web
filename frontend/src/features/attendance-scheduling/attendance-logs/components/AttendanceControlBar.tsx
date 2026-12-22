import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { filterAttributes } from "./recordAppearance";
import "./recordFilters.css";
import { memo, useEffect } from "react";
import type { DatePreset, WorkLocation, AttendanceRecord, AttendanceScheduleOverride, EmployeeSummaryItem } from "../types";
import { FilterDropdown, filterTriggerClassName } from "@/shared/components/ui/filter-dropdown";
import { AttendanceDateRangePicker } from "./AttendanceDateRangePicker";
import { AttendanceExportMenu } from "./AttendanceExportMenu";
import type { Holiday } from "@/features/leave-holidays";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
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
  holidays?: Holiday[];
  scheduleTemplates?: ScheduleTemplate[];
  scheduleOverrides?: AttendanceScheduleOverride[];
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
  holidays = [],
  scheduleTemplates = [],
  scheduleOverrides,
}: AttendanceControlBarProps) {
  const $ui = useAppUiText();
  const { filters, hiddenControls } = useStatusPreferences();
  const hideStatus = hiddenControls?.includes("Status");
  const hideDate = hiddenControls?.includes("Date");
  useEffect(() => {
    if (hideStatus && filterStatus !== "all") setFilterStatus("all");
    if (hideDate && filterDatePreset !== "today") {
      setFilterDatePreset("today");
      setSingleDate(todayYMD);
      setFromDate("");
      setToDate("");
    }
  }, [hideStatus, hideDate, filterStatus, filterDatePreset, todayYMD, setFilterStatus,
    setFilterDatePreset, setSingleDate, setFromDate, setToDate]);
  const hasAdvancedFilter = [
    filterBranch && filterBranch !== "all",
    filterDivision && filterDivision !== "all",
    filterDepartment && filterDepartment !== "all",
    filterRole && filterRole !== "all",
    filterEmploymentType && filterEmploymentType !== "all",
    filterEmployeeLevel,
    filterWorkLocation && filterWorkLocation !== "all",
  ].some(Boolean);
  const hasDateFilter = Boolean(filterDatePreset && filterDatePreset !== "today");

  const isFiltered = Boolean(searchQuery) || hasAdvancedFilter || hasDateFilter || filterStatus !== "all";

  const statusOptions = [
    { value: "all", label: filters?.statusLabel ?? $ui("All Statuses") },
    ...Object.entries(STATUS_CONFIG).map(([key, status]) => ({ value: key, label: $ui(status.label) })),
  ];

  const handleResetFilters = () => {
    setSearchQuery(""); setFilterBranch?.(""); setFilterDivision?.("all"); setFilterDepartment("all"); setFilterRole?.("all");
    setFilterEmploymentType?.("all"); setFilterEmployeeLevel?.(""); setFilterStatus("all");
    setFilterWorkLocation("all"); setFilterDatePreset("today"); setFromDate(""); setToDate(""); setSingleDate(todayYMD);
    if (typeof window !== "undefined") {
      localStorage.removeItem("hrm_attendance_filters_v3");
    }
  };

  return (
    <section aria-label={$ui("Attendance Records")} className="rounded-t-xl border-x border-t border-border bg-card shadow-sm max-sm:hidden">
      <div className="hidden flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:flex sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">{$ui("Attendance Records")}</h2>
        <span className="text-xs font-medium text-muted-foreground tabular-nums dark:text-slate-300">
          {$ui(filteredRecordsCount === 1 ? "{{value0}} record" : "{{value0}} records", { value0: filteredRecordsCount.toLocaleString() })}
        </span>
      </div>

      <div {...filterAttributes(filters)} className="space-y-4 p-4 sm:p-5">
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
              aria-label={$ui("Search name, notes")}
              placeholder={filters?.placeholder ?? $ui("Search name, notes")}
              className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
            />
          </div>

          <div className="record-filter-actions hidden items-center gap-2 sm:flex sm:flex-wrap md:ml-auto">
            {!hideStatus && <FilterDropdown
              label={filters?.statusLabel ?? $ui("Status")}
              value={filterStatus}
              options={statusOptions}
              onChange={setFilterStatus}
            />}
            {!hideDate && <AttendanceDateRangePicker
              emptyLabel={filters?.dateLabel}
              filterDatePreset={filterDatePreset}
              setFilterDatePreset={setFilterDatePreset}
              singleDate={singleDate}
              setSingleDate={setSingleDate}
              fromDate={fromDate}
              setFromDate={setFromDate}
              toDate={toDate}
              setToDate={setToDate}
              todayYMD={todayYMD}
            />}
            <FilterFlyoutMenu
              buttonLabel={filters?.label ?? "Filters"}
              buttonClassName={`${filterTriggerClassName} md:min-w-0 shadow-none ${hasAdvancedFilter ? "border-primary text-primary" : ""}`}
              align="end"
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
            <AttendanceExportMenu
              activeTab="records"
              records={records}
              summaries={summaries}
              isFourPunchMode={isFourPunchMode}
              shifts={shifts}
              holidays={holidays}
              scheduleTemplates={scheduleTemplates}
              scheduleOverrides={scheduleOverrides}
              todayYMD={todayYMD}
            />
            {isFiltered && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="h-9 shrink-0 rounded-full border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-slate-300 dark:hover:bg-secondary dark:hover:text-white md:h-10 md:rounded-lg"
              >
                {$ui("Clear Filters")}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
