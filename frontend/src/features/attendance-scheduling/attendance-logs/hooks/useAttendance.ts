import { useState, useMemo, useCallback } from "react";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { toYMD, todayYMD as todayYMDLib } from "@/lib/date";
import type { AttendanceRecord, NewRecordForm, Employee } from "../types";
import { useAttendanceData } from "./useAttendanceData";
import { useAttendanceFilters } from "./useAttendanceFilters";
import { useAttendanceMetrics } from "./useAttendanceMetrics";
import { useAttendanceMutations } from "./useAttendanceMutations";
import { useAttendancePermissions } from "./useAttendancePermissions";
import { useHolidays } from "@/features/leave-holidays";
import { attendanceCache } from "../services/attendanceCacheService";

export function useAttendance() {
  const { role, isAdmin, loading: permsLoading, can, isLineManager, canEdit: permsCanEdit, isReadOnly } = usePermissions();
  const { isSuperAdmin, isBranchAdmin, userBranchName, userBranchId, effectiveBranchName, isPartnerBranchBlocked, branches: contextBranches } = useBranchScope();
  const { employee: currentEmp } = useMyEmployee();

  const perms = useAttendancePermissions({
    role, isAdmin, permsCanEdit, isReadOnly, isLineManager,
    isSuperAdmin, isBranchAdmin, isPartnerBranchBlocked, can, currentEmp,
  });

  const todayYMD = todayYMDLib();
  const data = useAttendanceData(perms.isLeader, perms.canViewAllBranches, currentEmp as unknown as Employee, isLineManager, permsLoading);

  const visibleRecords = useMemo(() => {
    if (perms.isLeader) return data.records;
    const myId = data.myEmployee?.id || currentEmp?.id;
    if (!myId) return data.records;
    return data.records.filter((r) => r.employee_id === myId);
  }, [perms.isLeader, data.records, data.myEmployee?.id, currentEmp?.id]);

  const visibleEmployees = useMemo(() => {
    if (perms.isLeader) return data.employees;
    const emp = data.myEmployee || (currentEmp as unknown as Employee);
    return emp ? [emp] : data.employees;
  }, [perms.isLeader, data.employees, data.myEmployee, currentEmp]);

  const visibleRecordEmployees = useMemo(() => {
    if (perms.isLeader) return data.recordEmployees;
    const emp = data.myEmployee || (currentEmp as unknown as Employee);
    return emp ? [emp] : data.recordEmployees;
  }, [perms.isLeader, data.recordEmployees, data.myEmployee, currentEmp]);

  const safeBranches = useMemo(() => {
    if (data.branches?.length) return data.branches.filter((b: any) => !b.is_site);
    if (contextBranches?.length) return contextBranches.filter((b) => !b.is_site).map((b) => ({ id: b.id, name: b.name }));
    const cached = attendanceCache.getCachedBranches();
    if (cached?.length) return cached;
    const empBranches = new Map<string, string>();
    data.employees.forEach((e) => {
      if (e.branch_id && e.branches?.name) empBranches.set(e.branch_id, e.branches.name);
    });
    return Array.from(empBranches.entries()).map(([id, name]) => ({ id, name }));
  }, [data.branches, contextBranches, data.employees]);

  const scopedData = useMemo(() => ({
    ...data,
    branches: safeBranches,
    records: visibleRecords,
    employees: visibleEmployees,
  }), [data, safeBranches, visibleRecords, visibleEmployees]);

  const holidaysState = useHolidays(data.targetBranch);
  const filters = useAttendanceFilters(visibleRecords, visibleEmployees, todayYMD, holidaysState.holidays, data.leaveDays);

  // Employees on leave today, for the banner: approved outranks pending, and only
  // people in the caller's visible scope are listed.
  const onLeaveToday = useMemo(() => {
    const entries = (data.leaveDays || []).filter((day) => day.date === todayYMD);
    if (!entries.length) return [];
    const visibleIds = new Set(visibleEmployees.map((employee) => employee.id));
    const byEmployee = new Map<string, (typeof entries)[number]>();
    for (const day of entries) {
      if (!visibleIds.has(day.employeeId)) continue;
      const existing = byEmployee.get(day.employeeId);
      if (existing?.status === "approved") continue;
      byEmployee.set(day.employeeId, day);
    }
    return [...byEmployee.values()];
  }, [data.leaveDays, todayYMD, visibleEmployees]);

  const currentBranchName = (effectiveBranchName && !["Select Branch", "Selected Branch"].includes(effectiveBranchName))
    ? effectiveBranchName
    : userBranchName || scopedData.employees[0]?.branches?.name || "Main Office";

  const metrics = useAttendanceMetrics({
    records: visibleRecords,
    employees: visibleEmployees,
    workLocations: data.workLocations,
    activeScopeRecords: filters.activeScopeRecords,
    todayYMD,
    branchName: currentBranchName,
    rosterDate: filters.rosterDate,
    matrixMonth: filters.matrixMonth,
    filterDepartment: filters.filterDepartment,
    searchQuery: filters.searchQuery,
    holidays: holidaysState.holidays,
  });

  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [showLogModal, setShowLogModal] = useState(false);
  const mutations = useAttendanceMutations({
    employees: data.employees,
    records: data.records,
    todayYMD,
    fetchData: data.fetchData,
    setSelectedRecord,
    setEditingRecord,
    selectedRecord,
  });

  const [newRecord, setNewRecord] = useState<NewRecordForm>({
    employee_id: "",
    date: toYMD(new Date()),
    clock_in: "08:00",
    clock_out: "17:00",
    status: "ontime",
    late_minutes: 0,
    notes: "",
    work_location_id: "",
  });

  const myTodayRecord = useMemo(() => {
    if (!data.myEmployee) return null;
    return data.records.find((r) => r.employee_id === data.myEmployee?.id && r.date === todayYMD) || null;
  }, [data.myEmployee, data.records, todayYMD]);

  const openLogModal = useCallback(() => {
    if (!perms.canViewAll) setNewRecord((p) => ({ ...p, employee_id: data.myEmployee?.id || "" }));
    setShowLogModal(true);
  }, [perms.canViewAll, data.myEmployee?.id]);

  const handleSaveNewRecord = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await mutations.handleSaveNewRecord(newRecord);
    if (ok) {
      setShowLogModal(false);
      setNewRecord({ employee_id: "", date: todayYMD, clock_in: "08:00", clock_out: "17:00", status: "ontime", late_minutes: 0, notes: "", work_location_id: "" });
    }
  }, [mutations, newRecord, todayYMD]);

  const handleUpdateRecord = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (perms.canManage && editingRecord) await mutations.handleUpdateRecord(editingRecord);
  }, [perms.canManage, mutations, editingRecord]);

  return {
    ...perms,
    todayYMD,
    userBranchName,
    userBranchId,
    isFourPunchMode: false,
    selectedRecord,
    setSelectedRecord,
    editingRecord,
    setEditingRecord,
    showLogModal,
    setShowLogModal,
    newRecord,
    setNewRecord,
    myTodayRecord,
    data: scopedData,
    filters,
    metrics,
    mutations,
    holidays: holidaysState.holidays,
    holidaysState,
    onLeaveToday,
    openLogModal,
    handleSaveNewRecord,
    handleUpdateRecord,
  };
}
