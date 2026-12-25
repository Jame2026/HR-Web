import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import type { Employee, AttendanceRecord, AttendanceScheduleOverride, WorkLocation, BiometricDevice } from "../types";
import { attendanceCache } from "../services/attendanceCacheService";
import { fetchAttendanceFromDb } from "./attendanceDataFetcher";
import type { LeaveDayEntry } from "../services/attendanceLeaveService";
import type { MissionDayEntry } from "../services/attendanceMissionDays";

export function useAttendanceData(
  isLeader: boolean,
  canViewAllBranches: boolean = false,
  fallbackEmployee?: Employee | null,
  isLineManager: boolean = false,
  permsLoading: boolean = false
) {
  const { user } = useAuth();
  const { targetBranch, isPartnerBranchBlocked, userBranchName, userBranchId, visibleBranches } = useBranchScope();

  const cacheKey = `v4_${targetBranch || "none"}_${isLeader ? "leader" : "emp"}_${canViewAllBranches ? "all" : "branch"}_${isLineManager ? "lm" : "norm"}_${user?.email || ""}`;
  const initialCached = attendanceCache.getCachedAttendance(cacheKey);

  const [records, setRecords] = useState<AttendanceRecord[]>(initialCached?.records || []);
  const [employees, setEmployees] = useState<Employee[]>(initialCached?.employees || []);
  const [recordEmployees, setRecordEmployees] = useState<Employee[]>(initialCached?.recordEmployees || initialCached?.employees || []);
  const [myEmployee, setMyEmployee] = useState<Employee | null>(fallbackEmployee || null);
  const [workLocations, setWorkLocations] = useState<WorkLocation[]>(() => attendanceCache.getCachedWorkLocations() || []);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>(() => {
    const cached = attendanceCache.getCachedBranches();
    if (cached?.length) return cached;
    if (visibleBranches?.length) return visibleBranches.map((b) => ({ id: b.id, name: b.name }));
    return [];
  });
  const [divisions, setDivisions] = useState<string[]>(() => attendanceCache.getCachedTableValues("divisions") || []);
  const [depts, setDepts] = useState<string[]>(() => attendanceCache.getCachedTableValues("departments") || []);
  const [positions, setPositions] = useState<string[]>(() => attendanceCache.getCachedTableValues("positions") || []);
  const [employeeTypes, setEmployeeTypes] = useState<string[]>(["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"]);
  const [employeeLevels, setEmployeeLevels] = useState<string[]>(() => attendanceCache.getCachedTableValues("employee_levels") || ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]);
  const [biometricDevices, setBiometricDevices] = useState<BiometricDevice[]>([]);
  const [loading, setLoading] = useState(!initialCached);
  // Leave is fetched beside the punches: a day on leave may have no attendance row,
  // so it cannot be attached to anything the listing returns.
  const [leaveDays, setLeaveDays] = useState<LeaveDayEntry[]>([]);
  const [missionDays, setMissionDays] = useState<MissionDayEntry[]>([]);
  const [scheduleOverrides, setScheduleOverrides] = useState<AttendanceScheduleOverride[]>(initialCached?.scheduleOverrides || []);

  const isMountedRef = useRef(true);
  const activeRequestRef = useRef<{ key: string } | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 1. Load static reference configuration once on mount (cached for 5 minutes)
  useEffect(() => {
    Promise.all([
      attendanceCache.getBranches(),
      attendanceCache.getWorkLocations(),
      attendanceCache.getTableValues("divisions", []),
      attendanceCache.getTableValues("departments", []),
      attendanceCache.getTableValues("positions", []),
      Promise.resolve(["FULL-TIME", "HOD", "INTERNSHIP", "PART-TIME"]),
      attendanceCache.getTableValues("employee_levels", ["Intern", "Junior", "Mid-level", "Senior", "Lead", "Manager", "Director", "Executive"]),
      targetBranch ? attendanceCache.getBiometricDevices(targetBranch) : Promise.resolve([]),
      user?.email ? attendanceCache.getMyEmployee(user.email) : Promise.resolve(null),
    ]).then(([b, wl, div, d, pos, et, el, bio, me]) => {
      if (!isMountedRef.current) return;
      if (b.length) setBranches(b);
      if (wl.length) setWorkLocations(wl);
      if (div.length) setDivisions(div);
      if (d.length) setDepts(d);
      if (pos.length) setPositions(pos);
      if (et.length) setEmployeeTypes(et);
      if (el.length) setEmployeeLevels(el);
      if (bio.length) setBiometricDevices(bio);
      if (me) setMyEmployee((prev) => ({ ...prev, ...me }));
    }).catch((e) => console.warn("Failed loading attendance reference data:", e));
  }, [targetBranch, user?.email]);

  const myEmployeeRef = useRef(myEmployee);
  useEffect(() => {
    myEmployeeRef.current = myEmployee;
  }, [myEmployee]);

  // 2. Fetch attendance records without cyclic dependencies
  const fetchData = useCallback(
    async (opts?: { silent?: boolean; force?: boolean }) => {
      const silent = opts?.silent ?? false;
      const force = opts?.force ?? false;

      if (permsLoading || activeRequestRef.current?.key === cacheKey) return;
      const request = { key: cacheKey };
      activeRequestRef.current = request;

      const cached = attendanceCache.getCachedAttendance(cacheKey);
      if (cached && !force && attendanceCache.isAttendanceFresh(cacheKey)) {
        setRecords(cached.records);
        setEmployees(cached.employees);
        setRecordEmployees(cached.recordEmployees || cached.employees);
        setScheduleOverrides(cached.scheduleOverrides || []);
        setLoading(false);
        activeRequestRef.current = null;
        return;
      }

      if (!silent && !cached) setLoading(true);

      try {
        const cachedMe = user?.email ? await attendanceCache.getMyEmployee(user.email) : null;
        const currentEmp = cachedMe || fallbackEmployee || myEmployeeRef.current;

        const { records: resRecords, employees: resEmployees, recordEmployees: resRecordEmployees, leaveDays: resLeaveDays, missionDays: resMissionDays, scheduleOverrides: resScheduleOverrides } = await fetchAttendanceFromDb({
          targetBranch,
          isLeader,
          canViewAllBranches,
          isLineManager,
          isPartnerBranchBlocked,
          userEmail: user?.email,
          cachedWorkLocs: workLocations,
          empRecord: currentEmp,
        });

        if (!isMountedRef.current || activeRequestRef.current !== request) return;

        setRecords(resRecords);
        setEmployees(resEmployees);
        setRecordEmployees(resRecordEmployees);
        if (cachedMe) setMyEmployee((prev) => ({ ...prev, ...cachedMe }));

        // Leave days arrive with the listing, scoped to the same employees, so the
        // table and the records can never disagree about who is on leave.
        setLeaveDays(resLeaveDays);
        setMissionDays(resMissionDays);
        setScheduleOverrides(resScheduleOverrides);

        attendanceCache.setCachedAttendance(cacheKey, {
          records: resRecords,
          employees: resEmployees,
          recordEmployees: resRecordEmployees,
          scheduleOverrides: resScheduleOverrides,
        });
      } catch (err) {
        if (activeRequestRef.current !== request) return;
        console.error("Failed to load attendance data:", err);
        toast(appUiText("Error"), appUiText("Could not load attendance data"), "error");
      } finally {
        if (activeRequestRef.current === request) {
          activeRequestRef.current = null;
          if (isMountedRef.current) setLoading(false);
        }
      }
    },
    [permsLoading, cacheKey, user?.email, fallbackEmployee, targetBranch, isLeader, canViewAllBranches, isLineManager, isPartnerBranchBlocked, workLocations]
  );

  // 3. Single initial fetch or when branch/scope changes
  useEffect(() => {
    if (permsLoading) return;
    fetchData({ silent: !!attendanceCache.getCachedAttendance(cacheKey) });
  }, [permsLoading, targetBranch, cacheKey, fetchData]);

  // 4. Poll through the authenticated API instead of subscribing to Supabase Realtime.
  useEffect(() => {
    const timer = window.setInterval(() => {
      attendanceCache.invalidateAttendance(targetBranch);
      void fetchData({ silent: true, force: true });
    }, 30_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [targetBranch, fetchData]);

  return {
    records, setRecords, employees, setEmployees, recordEmployees, setRecordEmployees, myEmployee, setMyEmployee,
    workLocations, branches, divisions, depts, positions, employeeTypes, employeeLevels,
    biometricDevices, loading, targetBranch, isPartnerBranchBlocked,
    userBranchName, userBranchId, fetchData, leaveDays, missionDays,
    scheduleOverrides, setScheduleOverrides,
  };
}
