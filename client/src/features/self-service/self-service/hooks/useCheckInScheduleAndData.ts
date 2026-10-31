import { useState, useEffect, useMemo } from "react";
import { todayYMD, zonedDayOfWeek } from "@/lib/date";
import { DEFAULT_WORK_SCHEDULE, getScheduleForDate } from "@/lib/workSchedule";
import { getCachedSystemScheduleSettings } from "@/services/systemSettingsCache";
import {
  resolveEmployeeDailySchedule,
  enrichAttendanceRecordWithDynamicSchedule,
} from "@/features/time-attendance/attendance/utils/scheduleDisplayUtils";
import { useEmployeeBranchGeofence } from "./checkin/useEmployeeBranchGeofence";
import { useEmployeeOutsideWork } from "./checkin/useEmployeeOutsideWork";
import { useEmployeeShiftAssignment } from "./checkin/useEmployeeShiftAssignment";
import { useEmployeeAttendanceRecords } from "./checkin/useEmployeeAttendanceRecords";

interface UseCheckInScheduleAndDataProps {
  employeeId: string;
}

export function useCheckInScheduleAndData({ employeeId }: UseCheckInScheduleAndDataProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [globalWorkStartTime, setGlobalWorkStartTime] = useState("08:00");
  const [scheduleSettings, setScheduleSettings] = useState(DEFAULT_WORK_SCHEDULE);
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

  const { branch, branchLoading, defaultWorkLocationId } = useEmployeeBranchGeofence(employeeId);
  const { assignedShift, scheduleTemplates, shifts } = useEmployeeShiftAssignment(employeeId, today);
  const { records, todayRecord, loading, loadRecords } = useEmployeeAttendanceRecords(employeeId, today);
  const { activeOutsideWork, todayOutsideWork } = useEmployeeOutsideWork(
    employeeId,
    today,
    scheduleSettings.timezone,
    loadRecords
  );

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

  const breakStartTime = branch?.break_start_time
    ? branch.break_start_time.slice(0, 5)
    : scheduleSettings.breakStartTime;
  const breakEndTime = branch?.break_end_time
    ? branch.break_end_time.slice(0, 5)
    : scheduleSettings.breakEndTime;

  const effectiveLateGraceMinutes =
    branch?.late_grace_minutes != null ? branch.late_grace_minutes : scheduleSettings.lateGraceMinutes;
  const effectiveEarlyLeaveGraceMinutes =
    branch?.early_leave_grace_minutes != null
      ? branch.early_leave_grace_minutes
      : scheduleSettings.earlyLeaveGraceMinutes;

  const effectiveScheduleSettings = useMemo(
    () => ({
      ...scheduleSettings,
      lateGraceMinutes: effectiveLateGraceMinutes,
      earlyLeaveGraceMinutes: effectiveEarlyLeaveGraceMinutes,
    }),
    [scheduleSettings, effectiveLateGraceMinutes, effectiveEarlyLeaveGraceMinutes]
  );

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
