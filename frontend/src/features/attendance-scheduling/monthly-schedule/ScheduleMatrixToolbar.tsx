import { RecordSettingsButton } from "../attendance-logs/components/StatusStyleProvider";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, memo } from "react";
import type { MatrixViewMode } from "./types";
import { FilterFlyoutMenu } from "@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu";
import { AttendanceDateRangePicker } from "@/features/attendance-scheduling/attendance-logs/components/AttendanceDateRangePicker";
import { computeDateRangeBounds } from "@/features/attendance-scheduling/attendance-logs/hooks/attendanceDateRangeUtils";
import type { WorkLocation } from "../attendance-logs/types";
import type { DatePreset } from "../attendance-logs/types";

interface ScheduleMatrixToolbarProps {
  search: string;
  setSearch: (val: string) => void;
  prevMonth: () => void;
  nextMonth: () => void;
  monthStartYMD: string;
  monthEndYMD: string;
  todayYMD: string;
  onApplyMonthRange: (bounds: { start: string; end: string }) => void;
  filterDept: string;
  setFilterDept: (val: string) => void;
  filterWorkLocation: string;
  setFilterWorkLocation: (val: string) => void;
  filterRole: string;
  setFilterRole: (val: string) => void;
  filterEmploymentType: string;
  setFilterEmploymentType: (val: string) => void;
  filterEmployeeLevel: string;
  setFilterEmployeeLevel: (val: string) => void;
  departmentList: string[];
  branches: { id: string; name: string }[];
  workLocations: { id: string; name: string; branch_id: string }[];
  filterBranch?: string;
  setFilterBranch?: (val: string) => void;
  filterDivision?: string;
  setFilterDivision?: (val: string) => void;
  divisionList?: string[];
  positionList: string[];
  employeeTypeList: string[];
  employeeLevelList: string[];
  matrixViewMode?: MatrixViewMode;
  setMatrixViewMode?: (mode: MatrixViewMode) => void;
}

const LEGEND = [
  { key: "S", label: "Scheduled", className: "bg-primary text-primary-foreground" },
  { key: "C", label: "Clocked", className: "bg-primary/10 text-primary ring-1 ring-inset ring-primary/40" },
  { key: "L", label: "Deficit", className: "bg-primary text-primary-foreground" },
  { key: "O", label: "OFF", className: "bg-[#1E293B] text-white" },
];

export const ScheduleMatrixToolbar = memo(function ScheduleMatrixToolbar({
  search,
  setSearch,
  prevMonth,
  nextMonth,
  monthStartYMD,
  monthEndYMD,
  todayYMD,
  onApplyMonthRange,
  filterBranch,
  setFilterBranch,
  filterDivision,
  setFilterDivision,
  divisionList,
  filterDept,
  setFilterDept,
  filterWorkLocation,
  setFilterWorkLocation,
  filterRole,
  setFilterRole,
  filterEmploymentType,
  setFilterEmploymentType,
  filterEmployeeLevel,
  setFilterEmployeeLevel,
  departmentList,
  branches,
  workLocations,
  positionList,
  employeeTypeList,
  employeeLevelList,
  matrixViewMode = "timesheet",
  setMatrixViewMode,
}: ScheduleMatrixToolbarProps) {
  const $ui = useAppUiText();
  const [viewMenuOpen, setViewMenuOpen] = useState(false);

  // The matrix is month-scoped, so surface the preset that produced this month when one matches.
  const activePreset = useMemo<DatePreset>(() => {
    const candidates: DatePreset[] = ["today", "this_week", "last_week", "this_month", "last_month"];
    const match = candidates.find((preset) => {
      const bounds = computeDateRangeBounds(preset, todayYMD);
      return bounds?.start === monthStartYMD && bounds?.end === monthEndYMD;
    });
    return match ?? "custom_range";
  }, [monthStartYMD, monthEndYMD, todayYMD]);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
        {/* Search with inline icon */}
        <div className="relative w-full sm:w-[340px]">
          <i
            className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={$ui("Search employee...")}
            aria-label={$ui("Search employee...")}
            className="w-full rounded-xl border border-input bg-muted/60 py-2 pl-9 pr-3 text-xs text-foreground transition-colors focus:border-primary/40 focus:bg-card focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        {/* S / C / L / O legend — timesheet only */}
        {matrixViewMode === "timesheet" && (
          <div className="flex flex-wrap items-center gap-1.5 select-none">
            {LEGEND.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-bold text-foreground"
              >
                <span
                  aria-hidden="true"
                  className={`flex size-3.5 items-center justify-center rounded-[3px] text-[8px] font-bold leading-none ${item.className}`}
                >
                  {item.key}
                </span>
                {$ui(item.label)}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* View mode */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setViewMenuOpen((v) => !v)}
            aria-expanded={viewMenuOpen}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
          >
            <span>{matrixViewMode === "timesheet" ? $ui("Time Sheet") : $ui("Roster")}</span>
            <i className={`ri-arrow-down-s-line text-white/90 transition-transform ${viewMenuOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>

          {viewMenuOpen && (
            <>
              <button type="button" aria-label={$ui("Close")} className="fixed inset-0 z-20" onClick={() => setViewMenuOpen(false)} />
              <div className="absolute left-0 top-full z-30 mt-1.5 w-36 rounded-xl border border-border bg-popover py-1 text-xs shadow-xl select-none">
                {(["roster", "timesheet"] as MatrixViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setMatrixViewMode?.(mode);
                      setViewMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left ${
                      matrixViewMode === mode
                        ? "bg-accent font-bold text-primary"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <span>{mode === "timesheet" ? $ui("Time Sheet") : $ui("Roster")}</span>
                    {matrixViewMode === mode && <i className="ri-check-line font-bold text-primary" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Date range — same control and presets as Attendance logs */}
        <AttendanceDateRangePicker
          filterDatePreset={activePreset}
          setFilterDatePreset={() => {}}
          singleDate={monthStartYMD}
          fromDate={monthStartYMD}
          toDate={monthEndYMD}
          todayYMD={todayYMD}
          variant="plain"
          onPeriodShift={(direction) => (direction === "prev" ? prevMonth() : nextMonth())}
          onApplyRange={onApplyMonthRange}
        />

        <FilterFlyoutMenu
          filterBranch={filterBranch}
          setFilterBranch={setFilterBranch}
          filterWorkLocation={filterWorkLocation}
          setFilterWorkLocation={setFilterWorkLocation}
          filterDivision={filterDivision}
          setFilterDivision={setFilterDivision}
          filterDepartment={filterDept}
          setFilterDepartment={setFilterDept}
          filterRole={filterRole}
          setFilterRole={setFilterRole}
          filterEmploymentType={filterEmploymentType}
          setFilterEmploymentType={setFilterEmploymentType}
          filterEmployeeLevel={filterEmployeeLevel}
          setFilterEmployeeLevel={setFilterEmployeeLevel}
          branches={branches}
          workLocations={workLocations as WorkLocation[]}
          divisions={divisionList}
          depts={departmentList}
          positions={positionList}
          employeeTypes={employeeTypeList}
          employeeLevels={employeeLevelList}
        />
        <RecordSettingsButton />
      </div>
    </div>
  );
});
