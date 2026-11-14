import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { DatePreset, WorkLocation, AttendanceRecord, EmployeeSummaryItem } from "../types";
import { AttendanceDateRangePicker } from "./AttendanceDateRangePicker";
import { AttendanceFilterSelects } from "./AttendanceFilterSelects";
import { AttendanceExportMenu } from "./AttendanceExportMenu";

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
  const isFiltered = Boolean(
    searchQuery || (filterBranch && filterBranch !== "all") || (filterDivision && filterDivision !== "all") || (filterDepartment && filterDepartment !== "all") || (filterRole && filterRole !== "all") ||
    (filterEmploymentType && filterEmploymentType !== "all") || Boolean(filterEmployeeLevel) ||
    (filterStatus && filterStatus !== "all") || (filterWorkLocation && filterWorkLocation !== "all") ||
    (filterDatePreset && filterDatePreset !== "today")
  );

  const handleResetFilters = () => {
    setSearchQuery(""); setFilterBranch?.(""); setFilterDivision?.("all"); setFilterDepartment("all"); setFilterRole?.("all");
    setFilterEmploymentType?.("all"); setFilterEmployeeLevel?.(""); setFilterStatus("all");
    setFilterWorkLocation("all"); setFilterDatePreset("today"); setFromDate(""); setToDate(""); setSingleDate(todayYMD);
    if (typeof window !== "undefined") {
      localStorage.removeItem("hrm_attendance_filters_v3");
    }
  };

  return (
    <div className="bg-white border-b border-border pb-3 pt-1 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Records Count Pill */}
        <div className="px-3.5 py-1 rounded-full bg-muted text-xs font-semibold text-primary dark:text-sky-300 flex items-center gap-2 shadow-2xs">
          <i className="ri-calendar-check-line text-xs text-primary dark:text-sky-400" />
          <span>{$ui("Attendance Records")}</span>
          <span className="px-2 py-0.2 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
            {filteredRecordsCount}
          </span>
        </div>

        {/* Right: Search, Date Range, Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center rounded-full border border-input bg-white px-3 py-1 h-8 w-56 md:w-64 focus-within:border-primary shadow-2xs">
            <i className="ri-search-line text-muted-foreground text-xs mr-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={$ui("Search name, notes")}
              className="flex-1 text-xs text-foreground placeholder-slate-400 bg-transparent focus:outline-none"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} className="text-muted-foreground hover:text-foreground cursor-pointer">
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>

          {/* Export Button (Cloud Download Icon) */}
          <AttendanceExportMenu
            activeTab="records"
            records={records}
            summaries={summaries}
            isFourPunchMode={isFourPunchMode}
            shifts={shifts}
          />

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

          <AttendanceFilterSelects
            divisions={divisions}
            filterDivision={filterDivision}
            setFilterDivision={setFilterDivision}
            departments={departments}
            filterDepartment={filterDepartment}
            setFilterDepartment={setFilterDepartment}
            roles={roles}
            filterRole={filterRole}
            setFilterRole={setFilterRole}
            employmentTypes={employmentTypes}
            filterEmploymentType={filterEmploymentType}
            setFilterEmploymentType={setFilterEmploymentType}
            employeeLevels={employeeLevels}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={setFilterEmployeeLevel}
            workLocations={workLocations}
            branches={branches}
            filterBranch={filterBranch}
            setFilterBranch={setFilterBranch}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={setFilterWorkLocation}
            filterStatus={filterStatus}
            setFilterStatus={setFilterStatus}
          />

          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-1 rounded-full border border-input bg-white hover:bg-accent text-muted-foreground hover:text-foreground text-xs font-medium transition-colors cursor-pointer flex items-center gap-1"
              title={$ui("Reset Filters")}
            >
              <i className="ri-refresh-line text-xs" />
              <span>{$ui("Reset")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
});
