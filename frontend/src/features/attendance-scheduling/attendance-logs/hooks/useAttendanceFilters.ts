import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { toYMD } from "@/lib/date";
import type { AttendanceRecord, DatePreset, Employee, ViewMode } from "../types";
import { computeDateRangeBounds } from "./attendanceDateRangeUtils";
import { recordsInAttendanceDateBounds, selectAttendanceRecords } from "./attendanceRecordSelection";
import type { LeaveDayEntry } from "../services/attendanceLeaveService";
import { useAttendanceFilterPersistence } from "./useAttendanceFilterPersistence";
import { useAttendanceFilterUrlState } from "./useAttendanceFilterUrlState";
import type { Holiday } from "@/features/leave-holidays";

export function useAttendanceFilters(
  records: AttendanceRecord[],
  employees: Employee[],
  todayYMD: string,
  holidays: Holiday[] = [],
  leaveDays: LeaveDayEntry[] = []
) {
  const { activeTab, setActiveTab, page, setPage } = useAttendanceFilterUrlState();

  const [viewModeState, setViewModeState] = useState<ViewMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("hrm_attendance_view_mode");
      if (saved === "table" || saved === "cards") return saved as ViewMode;
    }
    return "table";
  });

  const setViewMode = useCallback((mode: ViewMode) => {
    setViewModeState(mode);
    if (typeof window !== "undefined") localStorage.setItem("hrm_attendance_view_mode", mode);
  }, []);

  const {
    filterBranch,
    setFilterBranch,
    filterDivision,
    setFilterDivision,
    filterDepartment,
    setFilterDepartment,
    filterRole,
    setFilterRole,
    filterEmploymentType,
    setFilterEmploymentType,
    filterEmployeeLevel,
    setFilterEmployeeLevel,
    filterStatus,
    setFilterStatus,
    filterWorkLocation,
    setFilterWorkLocation,
    pageSize,
    setPageSize,
    resetFilterStorage,
  } = useAttendanceFilterPersistence();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterEmployeeId, setFilterEmployeeId] = useState("all");

  const isInitialMountRef = useRef(true);

  const [filterDatePreset, setFilterDatePreset] = useState<DatePreset>("today");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [singleDate, setSingleDate] = useState(toYMD(new Date()));
  const [rosterDate, setRosterDate] = useState(toYMD(new Date()));

  const now = new Date();
  const [matrixMonth, setMatrixMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);

  const departments = useMemo(() => Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort(), [employees]);
  const roles = useMemo(() => Array.from(new Set(employees.map((e) => e.role).filter(Boolean))).sort(), [employees]);
  const employmentTypes = useMemo(() => Array.from(new Set(employees.map((e) => e.employment_type || e.contract_type).filter(Boolean) as string[])).sort(), [employees]);

  const dateRangeBounds = useMemo(
    () => computeDateRangeBounds(filterDatePreset, todayYMD, singleDate, fromDate, toDate),
    [filterDatePreset, singleDate, fromDate, toDate, todayYMD]
  );

  const isMonthOrEmployeeFiltered = Boolean(
    (filterDatePreset && filterDatePreset !== "all") ||
    searchQuery.trim() ||
    (filterEmployeeId && filterEmployeeId !== "all") ||
    fromDate ||
    toDate
  );

  const [userSortOrder, setUserSortOrder] = useState<"asc" | "desc" | null>(null);
  const [sortField, setSortField] = useState<string>("date");

  // When filtering/searching by month or employee, display from the first day to the end day (asc: 01/10/2026 -> 30/31/10/2026).
  // Otherwise, default to newest records first (desc).
  const sortOrder: "asc" | "desc" = userSortOrder ?? (isMonthOrEmployeeFiltered ? "asc" : "desc");

  const toggleSort = useCallback((field: string) => {
    if (sortField === field) {
      setUserSortOrder((prev) => {
        const current = prev ?? (isMonthOrEmployeeFiltered ? "asc" : "desc");
        return current === "asc" ? "desc" : "asc";
      });
    } else {
      setSortField(field);
      setUserSortOrder("asc");
    }
  }, [sortField, isMonthOrEmployeeFiltered]);

  const activeScopeRecords = useMemo(
    () => recordsInAttendanceDateBounds(records, dateRangeBounds),
    [records, dateRangeBounds]
  );

  const filteredRecords = useMemo(() => selectAttendanceRecords(records, employees, {
    filterStatus,
    filterDivision,
    filterDepartment,
    filterRole,
    filterEmploymentType,
    filterEmployeeLevel,
    filterEmployeeId,
    filterWorkLocation,
    filterBranch,
    dateBounds: dateRangeBounds,
    searchQuery,
    todayYMD,
  }, sortField, sortOrder, holidays, leaveDays), [records, employees, filterStatus, filterDivision, filterDepartment, filterRole, filterEmploymentType, filterEmployeeLevel, filterEmployeeId, filterWorkLocation, filterBranch, dateRangeBounds, searchQuery, todayYMD, sortOrder, sortField, holidays, leaveDays]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(
    () => filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredRecords, safePage, pageSize]
  );

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    setPage(1);
  }, [searchQuery, filterBranch, filterDivision, filterDepartment, filterRole, filterEmploymentType, filterEmployeeLevel, filterEmployeeId, filterStatus, filterWorkLocation, filterDatePreset, fromDate, toDate, singleDate, pageSize, setPage]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages, setPage]);

  const changeRosterDate = useCallback((offsetDays: number) => {
    const d = new Date(`${rosterDate}T00:00:00`);
    d.setDate(d.getDate() + offsetDays);
    setRosterDate(toYMD(d));
  }, [rosterDate]);

  const isFiltered = Boolean(
    searchQuery ||
    (filterBranch && filterBranch !== "all") ||
    (filterDivision && filterDivision !== "all") ||
    (filterDepartment && filterDepartment !== "all") ||
    (filterRole && filterRole !== "all") ||
    (filterEmploymentType && filterEmploymentType !== "all") ||
    Boolean(filterEmployeeLevel) ||
    (filterEmployeeId && filterEmployeeId !== "all") ||
    (filterStatus && filterStatus !== "all") ||
    (filterWorkLocation && filterWorkLocation !== "all") ||
    (filterDatePreset && filterDatePreset !== "today")
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setFilterBranch("");
    setFilterDivision("all");
    setFilterDepartment("all");
    setFilterRole("all");
    setFilterEmploymentType("all");
    setFilterEmployeeLevel("");
    setFilterEmployeeId("all");
    setFilterStatus("all");
    setFilterWorkLocation("all");
    setFilterDatePreset("today");
    setFromDate("");
    setToDate("");
    setSingleDate(todayYMD);
    setUserSortOrder(null);
    resetFilterStorage();
  }, [todayYMD, setFilterBranch, setFilterDivision, setFilterDepartment, setFilterRole, setFilterEmploymentType, setFilterEmployeeLevel, setFilterStatus, setFilterWorkLocation, resetFilterStorage]);

  const divisions = useMemo(
    () => Array.from(new Set(employees.map((e) => e.division).filter(Boolean))),
    [employees]
  );

  return {
    activeTab,
    setActiveTab,
    viewMode: viewModeState,
    setViewMode,
    searchQuery,
    setSearchQuery,
    filterBranch,
    setFilterBranch,
    filterDivision,
    setFilterDivision,
    divisions,
    filterDepartment,
    setFilterDepartment,
    filterRole,
    setFilterRole,
    roles,
    filterEmploymentType,
    setFilterEmploymentType,
    employmentTypes,
    filterEmployeeLevel,
    setFilterEmployeeLevel,
    filterEmployeeId,
    setFilterEmployeeId,
    filterStatus,
    setFilterStatus,
    filterWorkLocation,
    setFilterWorkLocation,
    pageSize,
    setPageSize,
    page,
    setPage,
    filterDatePreset,
    setFilterDatePreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    singleDate,
    setSingleDate,
    rosterDate,
    setRosterDate,
    matrixMonth,
    setMatrixMonth,
    departments,
    dateRangeBounds,
    activeScopeRecords,
    filteredRecords,
    pagedRecords,
    totalPages,
    changeRosterDate,
    isFiltered,
    handleResetFilters,
    sortField,
    sortOrder,
    toggleSort,
  };
}
