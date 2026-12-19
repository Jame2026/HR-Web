import { useContext, useState, useMemo, useCallback, useEffect } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { ShiftCatalog } from "../attendance-logs/components/shifts-manager/useShiftsManager";
import { useAttendanceScheduleOverrides } from "../attendance-logs/hooks/useAttendanceScheduleOverrides";
import { attendanceCache } from "@/features/attendance-scheduling/attendance-logs/services/attendanceCacheService";
import { todayYMD as getTodayYMD, toYMD } from "@/lib/date";
import { DAY_NAMES_SHORT, CAMBODIA_OCTOBER_HOLIDAYS } from "./matrixConstants";
import { useMatrixDataLoader } from "./useMatrixDataLoader";
import { buildRosterRows } from "./matrixRosterBuilder";
import { resolveShiftCode } from "./matrixShiftHelper";
import type { DayColumn, EmployeeRosterRow } from "./types";

function filterValues(input: string, allowAll = true) {
  if (allowAll && input === "all") return [];
  return input.split(",").map(value => value.trim()).filter(Boolean);
}

function matchesAny(values: string[], match: (value: string) => boolean) {
  return values.length === 0 || values.some(match);
}

function sameName(value: string, name?: string) {
  return value.toLowerCase() === name?.toLowerCase();
}

function contractName(value: string) {
  return value.toLowerCase().replaceAll(/[-_]/g, " ");
}

function matchesLocation(id: string, employee?: { default_work_location_id?: string; branch_id?: string; site?: string }) {
  const location = employee?.default_work_location_id ?? "";
  if (id.startsWith("site:")) return location === id.slice(5);
  return location === id || employee?.branch_id === id || sameName(id, employee?.site);
}

export function useAttendanceScheduleMatrix() {
  const { targetBranch, isSuperAdmin, visibleBranches } = useBranchScope();
  const catalog = useContext(ShiftCatalog);

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date(2026, 8, 1));
  const [activeTab, setActiveTab] = useState<"schedules" | "no_schedules">("schedules");
  const [search, setSearch] = useState("");
  const [filterBranch, setFilterBranch] = useState("");
  const [filterDept, setFilterDept] = useState("all");
  const [filterWorkLocation, setFilterWorkLocation] = useState("all");
  const [filterDivision, setFilterDivision] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [filterEmploymentType, setFilterEmploymentType] = useState("all");
  const [filterEmployeeLevel, setFilterEmployeeLevel] = useState("");

  // Lookup data for filter flyout
  const [branches, setBranches] = useState<{ id: string; name: string }[]>(() => {
    const cached = attendanceCache.getCachedBranches();
    if (cached && cached.length > 0) return cached;
    if (visibleBranches && visibleBranches.length > 0) return visibleBranches.map((b) => ({ id: b.id, name: b.name }));
    return [];
  });
  const [workLocations, setWorkLocations] = useState<{ id: string; name: string; branch_id: string }[]>(() => {
    return (attendanceCache.getCachedWorkLocations() as any) || [];
  });
  const [divisionList, setDivisionList] = useState<string[]>(() => attendanceCache.getCachedTableValues("divisions") || []);
  const [positionList, setPositionList] = useState<string[]>(() => attendanceCache.getCachedTableValues("positions") || []);
  const [employeeTypeList] = useState<string[]>(["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"]);
  const [employeeLevelList, setEmployeeLevelList] = useState<string[]>(() => attendanceCache.getCachedTableValues("employee_levels") || ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]);

  useEffect(() => {
    attendanceCache.getBranches().then((data) => {
      if (data && data.length > 0) setBranches(data);
    }).catch(() => setBranches([]));
    attendanceCache.getWorkLocations().then((data) => {
      if (data && data.length > 0) setWorkLocations(data as any);
    }).catch(() => setWorkLocations([]));
    attendanceCache.getTableValues("divisions", []).then((data) => {
      if (data && data.length > 0) setDivisionList(data);
    });
    attendanceCache.getTableValues("positions", []).then((data) => {
      if (data && data.length > 0) setPositionList(data);
    });
    attendanceCache.getTableValues("employee_levels", ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]).then((data) => {
      if (data && data.length > 0) setEmployeeLevelList(data);
    });
  }, []);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const {
    loading,
    rawEmployees,
    rawShifts,
    rawTemplates,
    shiftAssignments,
    scheduleOverrides: overrides,
    setScheduleOverrides,
    templateAssignments,
    templatesById,
    attendanceRecords,
    loadMatrixData,
  } = useMatrixDataLoader(targetBranch, currentDate, isSuperAdmin);

  const { scheduleOverrides, availableShifts, updateScheduleOverride: handleUpdateCell } = useAttendanceScheduleOverrides({
    shifts: catalog?.catalogShifts ?? rawShifts, templates: rawTemplates, overrides, setScheduleOverrides,
  });

  const shiftAssignmentsByEmpDate = useMemo(() => {
    const map: Record<string, string> = {};
    const shiftsById = new Map<string, any>();
    rawShifts.forEach((s) => shiftsById.set(s.id, s));

    shiftAssignments.forEach((a) => {
      const sh = shiftsById.get(a.shift_id);
      if (sh?.shift_date) {
        map[`${a.employee_id}_${sh.shift_date}`] = resolveShiftCode(sh);
      }
    });
    return map;
  }, [rawShifts, shiftAssignments]);

  const scheduleOverridesByEmpDate = useMemo(() => {
    const map: Record<string, string> = {};
    const shiftsById = new Map<string, any>();
    rawShifts.forEach((s) => shiftsById.set(s.id, s));

    catalog?.catalogShifts.forEach(shift => shiftsById.set(shift.id, shift));
    scheduleOverrides.forEach((override) => {
      const key = `${override.employee_id}_${override.date}`;
      if (override.state === "off") {
        map[key] = "OFF";
      } else if (override.state === "shift" && override.shift_id) {
        const shift = shiftsById.get(override.shift_id);
        if (shift) map[key] = resolveShiftCode(shift);
      }
    });
    return map;
  }, [catalog?.catalogShifts, rawShifts, scheduleOverrides]);

  const prevMonth = useCallback(() => setCurrentDate((p) => new Date(p.getFullYear(), p.getMonth() - 1, 1)), []);
  const nextMonth = useCallback(() => setCurrentDate((p) => new Date(p.getFullYear(), p.getMonth() + 1, 1)), []);
  const goToMonth = useCallback((date: Date) => {
    setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
  }, []);

  const monthBounds = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return {
      start: toYMD(new Date(year, month, 1)),
      end: toYMD(new Date(year, month + 1, 0)),
    };
  }, [currentDate]);

  const dayColumns: DayColumn[] = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const cols: DayColumn[] = [];
    for (let day = 1; day <= totalDays; day++) {
      const d = new Date(year, month, day);
      const dayOfWeek = d.getDay();
      const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const holiday = month === 9 ? CAMBODIA_OCTOBER_HOLIDAYS[day] : undefined;

      cols.push({
        dayNumber: day,
        dayName: DAY_NAMES_SHORT[dayOfWeek],
        dateString,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isHoliday: Boolean(holiday),
        holidayName: holiday?.name,
        holidayCode: holiday?.code,
      });
    }
    return cols;
  }, [currentDate]);

  const hoursByCode = useMemo(() => new Map(
    catalog?.catalogShifts.filter(shift => shift.status !== "Disabled" && shift.total_work_hours > 0)
      .map(shift => [resolveShiftCode(shift), Number(shift.total_work_hours)] as const)
  ), [catalog?.catalogShifts]);

  const rosterRows: EmployeeRosterRow[] = useMemo(() => {
    return buildRosterRows({
      rawEmployees,
      templateAssignments,
      templatesById,
      dayColumns,
      attendanceRecords,
      hoursByCode,
      scheduleOverridesByEmpDate,
      shiftAssignmentsByEmpDate,
    });
  }, [
    rawEmployees,
    templateAssignments,
    templatesById,
    dayColumns,
    attendanceRecords,
    hoursByCode,
    scheduleOverridesByEmpDate,
    shiftAssignmentsByEmpDate,
  ]);

  const filteredRoster = useMemo(() => {
    const query = search.trim() ? search.toLowerCase() : "";
    const employees = new Map(rawEmployees.map(emp => [emp.id, emp]));
    const branches = filterValues(filterBranch, false);
    const locations = filterValues(filterWorkLocation);
    const divisions = filterValues(filterDivision);
    const departments = filterValues(filterDept);
    const roles = filterValues(filterRole);
    const contracts = filterValues(filterEmploymentType).map(contractName);
    const levels = filterValues(filterEmployeeLevel, false);

    return rosterRows.filter(row => {
      const emp = employees.get(row.id);
      const fields = [row.name, row.employeeCode, row.role, row.department];
      if (!fields.some(field => field.toLowerCase().includes(query))) return false;
      if (!matchesAny(branches, id => id === emp?.branch_id || sameName(id, emp?.branches?.name))) return false;
      if (!matchesAny(locations, id => matchesLocation(id, emp))) return false;
      if (!matchesAny(divisions, name => sameName(name, emp?.division))) return false;
      if (!matchesAny(departments, name => sameName(name, row.department))) return false;
      if (!matchesAny(roles, role => row.role.toLowerCase().includes(role.toLowerCase()))) return false;
      const contract = contractName(emp?.employment_type || emp?.contract_type || "");
      if (!matchesAny(contracts, name => contract.includes(name))) return false;
      return matchesAny(levels, level => emp?.employee_level?.toLowerCase().includes(level.toLowerCase()));
    });
  }, [rosterRows, search, filterBranch, filterDivision, filterDept, filterWorkLocation, filterRole, filterEmploymentType, filterEmployeeLevel, rawEmployees]);

  const scheduledEmployees = useMemo(
    () => filteredRoster.filter((r) => r.hasSchedule),
    [filteredRoster]
  );

  const unscheduledEmployees = useMemo(
    () => filteredRoster.filter((r) => !r.hasSchedule),
    [filteredRoster]
  );

  const departmentList = useMemo(() => {
    const set = new Set(rawEmployees.map((e) => e.department).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rawEmployees]);



  const currentDisplayList = activeTab === "schedules" ? scheduledEmployees : unscheduledEmployees;

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === currentDisplayList.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentDisplayList.map((e) => e.id)));
    }
  }, [selectedIds.size, currentDisplayList]);

  const toggleSelectOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return {
    currentDate,
    monthStartYMD: monthBounds.start,
    monthEndYMD: monthBounds.end,
    todayYMD: getTodayYMD(),
    prevMonth,
    nextMonth,
    goToMonth,
    dayColumns,
    rawEmployees,
    availableShifts,
    scheduledEmployees,
    unscheduledEmployees,
    departmentList,
    divisionList,
    branches,
    workLocations,
    positionList,
    employeeTypeList,
    employeeLevelList,
    search,
    setSearch,
    filterBranch,
    setFilterBranch,
    filterDivision,
    setFilterDivision,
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
    activeTab,
    setActiveTab,
    selectedIds,
    toggleSelectAll,
    toggleSelectOne,
    loading,
    handleUpdateCell,
    loadMatrixData,
  };
}
