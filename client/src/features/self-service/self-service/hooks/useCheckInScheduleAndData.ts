import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { addDaysYMD, todayYMD, zonedDayOfWeek } from "@/lib/date";
import { DEFAULT_WORK_SCHEDULE, getScheduleForDate, settingsFromRows } from "@/lib/workSchedule";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";
import { syncMultiDayOutsideWorkAttendance } from "@/features/operations/tasks/hooks/taskAttendanceSync";
import { getCachedSystemScheduleSettings } from "@/services/systemSettingsCache";
import {
  getOrFetchScheduleTemplates,
  getOrFetchShifts,
  resolveEmployeeDailySchedule,
  enrichAttendanceRecordWithDynamicSchedule,
} from "@/features/time-attendance/attendance/utils/scheduleDisplayUtils";
import type { ScheduleTemplate } from "@/features/time-attendance/attendance/components/schedule-templates/types";
import type { ManagedShift } from "@/features/time-attendance/attendance/components/shifts-manager/types";
import { getSynchronousCurrentUserEmployee } from "@/services/currentUserEmployee";

interface UseCheckInScheduleAndDataProps {
  employeeId: string;
}

export function useCheckInScheduleAndData({ employeeId }: UseCheckInScheduleAndDataProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [scheduleTemplates, setScheduleTemplates] = useState<ScheduleTemplate[]>([]);
  const [shifts, setShifts] = useState<ManagedShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [branch, setBranch] = useState<BranchGeofence | null>(null);
  const [branchLoading, setBranchLoading] = useState(true);
  const [globalWorkStartTime, setGlobalWorkStartTime] = useState("08:00");
  const [scheduleSettings, setScheduleSettings] = useState(DEFAULT_WORK_SCHEDULE);
  const [activeOutsideWork, setActiveOutsideWork] = useState<OutsideWorkTask | null>(null);
  const [todayOutsideWork, setTodayOutsideWork] = useState<OutsideWorkTask | null>(null);
  const [assignedShift, setAssignedShift] = useState<{ start_time: string; end_time: string; name: string } | null>(null);
  const [defaultWorkLocationId, setDefaultWorkLocationId] = useState<string | null>(null);
  const hasLoadedOnce = useRef(false);

  const today = todayYMD();

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    getCachedSystemScheduleSettings().then((next) => {
      setScheduleSettings(next);
      setGlobalWorkStartTime(next.workStartTime);
    });
  }, []);

  const inFlightAttendancePromise = useRef<Promise<any> | null>(null);
  const lastAttendanceFetchRef = useRef<{ key: string; time: number }>({ key: "", time: 0 });

  const loadRecords = useCallback(async (isInitial = false) => {
    if (!employeeId) return;
    const fetchKey = `${employeeId}_${today}`;
    if (!isInitial && lastAttendanceFetchRef.current.key === fetchKey && Date.now() - lastAttendanceFetchRef.current.time < 5000) {
      return;
    }
    if (inFlightAttendancePromise.current) {
      await inFlightAttendancePromise.current;
      return;
    }

    if (isInitial && !hasLoadedOnce.current) {
      setLoading(true);
    }

    inFlightAttendancePromise.current = (async () => {
      try {
        const fromDate = addDaysYMD(today, -30);
        const { data } = await supabase
          .from("attendance_records")
          .select("*")
          .is("deleted_at", null)
          .eq("employee_id", employeeId)
          .gte("date", fromDate)
          .order("date", { ascending: false });

        const all = data || [];
        setRecords(all);
        setTodayRecord(all.find((r) => r.date === today) || null);
        hasLoadedOnce.current = true;
        lastAttendanceFetchRef.current = { key: fetchKey, time: Date.now() };
      } finally {
        setLoading(false);
        inFlightAttendancePromise.current = null;
      }
    })();

    await inFlightAttendancePromise.current;
  }, [employeeId, today]);

  useEffect(() => {
    if (!employeeId) return;
    loadRecords(true);

    // Supabase Realtime subscription on attendance_records for this employee
    const channel = supabase
      .channel(`attendance_emp_${employeeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance_records",
          filter: `employee_id=eq.${employeeId}`,
        },
        () => {
          loadRecords(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [employeeId, loadRecords]);

  const loadRecordsRef = useRef(loadRecords);
  loadRecordsRef.current = loadRecords;
  const timezoneRef = useRef(scheduleSettings.timezone);
  timezoneRef.current = scheduleSettings.timezone;

  const lastTaskFetchRef = useRef<{ empId: string; date: string }>({ empId: "", date: "" });

  useEffect(() => {
    if (!employeeId) return;
    if (lastTaskFetchRef.current.empId === employeeId && lastTaskFetchRef.current.date === today) {
      return;
    }
    lastTaskFetchRef.current = { empId: employeeId, date: today };

    supabase
      .from("tasks")
      .select("id, title, due_date, work_status, work_checked_in_at, work_checked_out_at, work_address, created_at")
      .eq("assigned_to", employeeId)
      .eq("is_outside_work", true)
      .is("deleted_at", null)
      .then(async ({ data }) => {
        const list = (data as any[]) || [];
        const task =
          list.find((t) => t.work_status === "checked_in") ||
          list.find((t) => t.due_date === today || (t.work_checked_in_at && t.work_checked_in_at.startsWith(today))) ||
          list.find((t) => t.created_at && t.created_at.startsWith(today) && t.work_status !== "checked_out") ||
          null;

        setTodayOutsideWork(task);
        setActiveOutsideWork(task?.work_status === "checked_in" ? task : null);

        if (task?.work_checked_in_at && task.work_status === "checked_in") {
          const hasChanges = await syncMultiDayOutsideWorkAttendance(employeeId, timezoneRef.current);
          if (hasChanges) {
            loadRecordsRef.current();
          }
        }
      });
  }, [employeeId, today]);

  const lastShiftFetchRef = useRef<{ empId: string; date: string }>({ empId: "", date: "" });
  useEffect(() => {
    if (!employeeId) return;
    if (lastShiftFetchRef.current.empId === employeeId && lastShiftFetchRef.current.date === today) {
      return;
    }
    lastShiftFetchRef.current = { empId: employeeId, date: today };

    supabase
      .from("shift_assignments")
      .select("id, shift:shifts(id, start_time, end_time, shift_date, name)")
      .eq("employee_id", employeeId)
      .is("deleted_at", null)
      .then(({ data }) => {
        const list = (data as any[]) || [];
        const match = list.find((a) => a.shift && a.shift.shift_date === today && !a.shift.deleted_at);
        if (match?.shift) {
          setAssignedShift({
            start_time: match.shift.start_time.substring(0, 5),
            end_time: match.shift.end_time.substring(0, 5),
            name: match.shift.name,
          });
        } else {
          setAssignedShift(null);
        }
      });
  }, [employeeId, today]);

  // Fetch employee record to determine their assigned branch / work site (reuses session cache if available)
  useEffect(() => {
    if (!employeeId) return;
    setBranchLoading(true);
    (async () => {
      const cached = getSynchronousCurrentUserEmployee();
      let empData: any = null;
      if (cached?.id === employeeId && (cached.branches || cached.work_locations)) {
        empData = cached;
      } else {
        const { data } = await supabase
          .from("employees")
          .select(`
            branch_id, default_work_location_id,
            branches(id, name, location, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, late_grace_minutes, early_leave_grace_minutes, is_four_punch_enabled),
            work_locations:default_work_location_id(id, name, description, latitude, longitude, geofence_radius_m, work_start_time, work_end_time, break_start_time, break_end_time, late_grace_minutes, early_leave_grace_minutes, is_four_punch_enabled)
          `)
          .eq("id", employeeId)
          .maybeSingle();
        empData = data;
      }

      const mainBranch = (empData as any)?.branches;
      const assignedSite = (empData as any)?.work_locations;
      const hasSpecificSite = Boolean(empData?.default_work_location_id && assignedSite);

      setDefaultWorkLocationId(hasSpecificSite ? empData.default_work_location_id : null);

      if (hasSpecificSite && assignedSite) {
        // Employee is stationed at a specific Branch Site (e.g. KampongThom)
        setBranch({
          name: `${assignedSite.name} (${mainBranch?.name || "Site"})`,
          latitude: assignedSite.latitude ?? mainBranch?.latitude ?? null,
          longitude: assignedSite.longitude ?? mainBranch?.longitude ?? null,
          geofence_radius_m: assignedSite.geofence_radius_m || 100,
          work_start_time: assignedSite.work_start_time || "07:30",
          work_end_time: assignedSite.work_end_time || "17:00",
          break_start_time: assignedSite.break_start_time || "11:30",
          break_end_time: assignedSite.break_end_time || "13:00",
          late_grace_minutes: assignedSite.late_grace_minutes ?? mainBranch?.late_grace_minutes ?? 15,
          early_leave_grace_minutes: assignedSite.early_leave_grace_minutes ?? mainBranch?.early_leave_grace_minutes ?? 15,
          is_four_punch_enabled: assignedSite.is_four_punch_enabled ?? false,
        });
      } else if (mainBranch) {
        // Employee is stationed at their Main Branch Office (e.g. Pinex Agro)
        setBranch({
          name: mainBranch.name || "Main Branch",
          latitude: mainBranch.latitude ?? null,
          longitude: mainBranch.longitude ?? null,
          geofence_radius_m: mainBranch.geofence_radius_m || 100,
          work_start_time: mainBranch.work_start_time || "08:00",
          work_end_time: mainBranch.work_end_time || "17:00",
          break_start_time: mainBranch.break_start_time || "12:00",
          break_end_time: mainBranch.break_end_time || "13:00",
          late_grace_minutes: mainBranch.late_grace_minutes ?? 15,
          early_leave_grace_minutes: mainBranch.early_leave_grace_minutes ?? 15,
          is_four_punch_enabled: mainBranch.is_four_punch_enabled ?? false,
        });
      } else {
        setBranch(null);
      }

      setBranchLoading(false);
    })();
  }, [employeeId]);

  useEffect(() => {
    Promise.all([getOrFetchScheduleTemplates(), getOrFetchShifts()]).then(([tmpls, shfts]) => {
      setScheduleTemplates(tmpls);
      setShifts(shfts);
    });
  }, []);

  const isSaturday = zonedDayOfWeek(currentTime, scheduleSettings.timezone) === 6;
  const daySchedule = getScheduleForDate(scheduleSettings);

  // Compute dynamic daily schedule based on schedule templates, assigned shift, branch, etc.
  const dynamicSchedule = useMemo(() => {
    return resolveEmployeeDailySchedule({
      employeeId,
      date: today,
      branch,
      assignedShift,
      shifts,
      templates: scheduleTemplates,
    });
  }, [employeeId, today, branch, assignedShift, shifts, scheduleTemplates]);

  // Enrich all records with their dynamic schedule so false "late" flags are corrected
  const enrichedRecords = useMemo(() => {
    return records.map((r) =>
      enrichAttendanceRecordWithDynamicSchedule(r, employeeId, scheduleTemplates, shifts, branch)
    );
  }, [records, employeeId, scheduleTemplates, shifts, branch]);

  const enrichedTodayRecord = useMemo(() => {
    if (!todayRecord) return null;
    return enrichAttendanceRecordWithDynamicSchedule(todayRecord, employeeId, scheduleTemplates, shifts, branch);
  }, [todayRecord, employeeId, scheduleTemplates, shifts, branch]);

  // Auto-correct today's attendance record in the database if it was erroneously marked as late
  useEffect(() => {
    if (!todayRecord || !todayRecord.clock_in || todayRecord.date !== today) return;
    const enriched = enrichAttendanceRecordWithDynamicSchedule(
      todayRecord,
      employeeId,
      scheduleTemplates,
      shifts,
      branch
    );
    if (enriched.status !== todayRecord.status || enriched.late_minutes !== todayRecord.late_minutes) {
      supabase
        .from("attendance_records")
        .update({
          status: enriched.status,
          late_minutes: enriched.late_minutes,
        })
        .eq("id", todayRecord.id)
        .then(({ error }) => {
          if (!error) {
            setTodayRecord((prev) => (prev ? { ...prev, status: enriched.status, late_minutes: enriched.late_minutes } : null));
          }
        });
    }
  }, [todayRecord, today, employeeId, scheduleTemplates, shifts, branch]);

  const siteOrBranchStartTime = branch?.work_start_time ? branch.work_start_time.slice(0, 5) : null;
  const siteOrBranchEndTime = branch?.work_end_time ? branch.work_end_time.slice(0, 5) : null;

  const workStartTime =
    dynamicSchedule.startTime ||
    assignedShift?.start_time ||
    (!isSaturday && siteOrBranchStartTime) ||
    daySchedule?.startTime ||
    globalWorkStartTime ||
    "08:00";

  const workEndTime =
    dynamicSchedule.endTime ||
    assignedShift?.end_time ||
    (!isSaturday && siteOrBranchEndTime) ||
    daySchedule?.endTime ||
    (isSaturday ? "12:00" : "17:00");

  const breakStartTime = branch?.break_start_time ? branch.break_start_time.slice(0, 5) : scheduleSettings.breakStartTime;
  const breakEndTime = branch?.break_end_time ? branch.break_end_time.slice(0, 5) : scheduleSettings.breakEndTime;

  const effectiveLateGraceMinutes = branch?.late_grace_minutes != null ? branch.late_grace_minutes : scheduleSettings.lateGraceMinutes;
  const effectiveEarlyLeaveGraceMinutes = branch?.early_leave_grace_minutes != null ? branch.early_leave_grace_minutes : scheduleSettings.earlyLeaveGraceMinutes;

  const effectiveScheduleSettings = useMemo(() => ({
    ...scheduleSettings,
    lateGraceMinutes: effectiveLateGraceMinutes,
    earlyLeaveGraceMinutes: effectiveEarlyLeaveGraceMinutes,
  }), [scheduleSettings, effectiveLateGraceMinutes, effectiveEarlyLeaveGraceMinutes]);

  return {
    records: enrichedRecords,
    todayRecord: enrichedTodayRecord,
    loading,
    currentTime,
    branch,
    branchLoading,
    scheduleSettings: effectiveScheduleSettings,
    activeOutsideWork,
    todayOutsideWork,
    assignedShift,
    defaultWorkLocationId,
    today,
    daySchedule,
    workStartTime,
    workEndTime,
    breakStartTime,
    breakEndTime,
    shiftTitle: dynamicSchedule.shiftTitle,
    shiftCode: dynamicSchedule.shiftCode,
    isOff: dynamicSchedule.isOff,
    dynamicSchedule,
    loadRecords,
  };
}
