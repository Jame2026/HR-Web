import { useState, useCallback, useRef } from "react";
import { zonedDayOfWeek, zonedParts } from "@/lib/date";
import { api } from "@/shared/lib/apiClient";
import { notifyAttendanceEvent } from "@/lib/attendanceNotify";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";

interface UseClockInOutActionsProps {
  employeeId: string;
  employeeName: string;
  today: string;
  todayRecord: AttendanceRecord | null;
  branch: BranchGeofence | null;
  scheduleSettings: {
    timezone: string;
    lateGraceMinutes: number;
    earlyLeaveGraceMinutes: number;
    breakStartTime: string;
    breakEndTime: string;
  };
  daySchedule: { startTime: string; endTime: string } | null;
  workStartTime: string;
  workEndTime: string | null;
  defaultWorkLocationId: string | null;
  todayOutsideWork: OutsideWorkTask | null;
  notes: string;
  setNotes: (n: string) => void;
  earlyCheckoutReason: string;
  setEarlyCheckoutReason: (r: string) => void;
  resetCheckInFlow: () => void;
  showToast: (type: string, message: string) => void;
  loadRecords: (isInitial?: boolean, force?: boolean) => Promise<void>;
}

export function useClockInOutActions({
  employeeId, employeeName, today, todayRecord, branch, scheduleSettings,
  workStartTime, workEndTime, todayOutsideWork,
  notes, setNotes, earlyCheckoutReason, setEarlyCheckoutReason,
  resetCheckInFlow, showToast, loadRecords,
}: UseClockInOutActionsProps) {
  const [processing, setProcessing] = useState(false);
  const clockInInFlight = useRef(false);

  const handleClockIn = useCallback(async (distance?: number | null) => {
    if (clockInInFlight.current) return;
    clockInInFlight.current = true;
    try {
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work task today. Please check in via Task Management.");
      return;
    }
    const [startHour = 8, startMinute = 0] = workStartTime.split(":").map(Number);
    const nowZ = zonedParts(new Date(), scheduleSettings.timezone);
    const lateMinutes = nowZ.minutesOfDay - (startHour * 60 + startMinute);
    if (lateMinutes > scheduleSettings.lateGraceMinutes && !notes.trim()) {
      setProcessing(false);
      resetCheckInFlow();
      showToast("error", "Please enter a reason for late check-in.");
      return;
    }
    // The server takes the time from its own clock and decides status and late minutes.
    let result: { time: string; rawLateMinutes: number; record: { status: string; late_minutes: number | null } } | null = null;
    let error: any = null;
    try {
      result = await api.post("/attendance/check-in", { notes: notes.trim() || undefined });
    } catch (err) {
      error = err;
    }
    setProcessing(false);
    resetCheckInFlow();
    if (error) {
      showToast("error", error?.message || "Failed to check in. Please try again.");
    } else if (result) {
      const timeStr = result.time;
      const rawLateMinutes = result.rawLateMinutes;
      const isLate = result.record.status === "late";
      const lateMinutes = result.record.late_minutes || 0;
      const now = new Date();
      const lateMessage = isLate
        ? ` — Late by ${lateMinutes}m (${rawLateMinutes}m after start)`
        : rawLateMinutes > 0
        ? ` — On time (${rawLateMinutes}m within grace period)`
        : " — On time!";
      const distInfo = distance != null ? ` (📍 ${distance}m from ${branch?.name || "building"})` : "";
      showToast("success", `Checked in at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${distInfo}${lateMessage}`);
      setNotes("");
      setEarlyCheckoutReason("");
      await loadRecords(false, true);
      notifyAttendanceEvent({
        employeeName, employeeId, type: "in", isException: isLate,
        exceptionMinutes: isLate ? lateMinutes : 0, date: today, time: timeStr, branchName: branch?.name,
        reason: isLate ? notes.trim() : undefined,
      });
    }
    } finally {
      clockInInFlight.current = false;
    }
  }, [todayOutsideWork, workStartTime, scheduleSettings, notes, resetCheckInFlow, showToast, setNotes, setEarlyCheckoutReason, loadRecords, employeeName, employeeId, today, branch]);

  const handleClockOut = useCallback(async (opts?: { distance?: number | null }) => {
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work assignment today. Please check out via Task Management.");
      return;
    }
    if (!todayRecord) return;
    // On-screen pre-check only; the server decides early leave from its own clock.
    const now = new Date();
    const nowZ = zonedParts(now, scheduleSettings.timezone);

    const isSaturday = zonedDayOfWeek(now, scheduleSettings.timezone) === 6;
    const defaultEndMin = isSaturday ? 12 * 60 : 17 * 60;
    const [endH, endM] = (workEndTime || "").split(":").map(Number);
    const rawEarlyMinutes = workEndTime
      ? Math.max(0, endH * 60 + endM - nowZ.minutesOfDay)
      : Math.max(0, defaultEndMin - nowZ.minutesOfDay);

    const effectiveEarlyGrace = branch?.early_leave_grace_minutes ?? scheduleSettings.earlyLeaveGraceMinutes ?? 15;
    const isEarlyLeave = rawEarlyMinutes > effectiveEarlyGrace;
    const isReasonInvalid = isEarlyLeave && !earlyCheckoutReason.trim();
    if (isReasonInvalid) {
      showToast("error", "Please enter a reason for early check-out.");
      return;
    }

    setProcessing(true);
    // The server records the time, early-leave minutes and hours worked, and checks the reason again.
    let result: { time: string; earlyMinutes: number; earlyLeave: boolean; hoursWorked: number | string | null } | null = null;
    let error: any = null;
    try {
      result = await api.post("/attendance/check-out", { earlyReason: isEarlyLeave ? earlyCheckoutReason.trim() : undefined });
    } catch (err) {
      error = err;
    }

    setProcessing(false);
    resetCheckInFlow();
    if (error) {
      showToast("error", error?.message || "Failed to check out. Please try again.");
    } else if (result) {
      const timeStr = result.time;
      const hoursWorked = result.hoursWorked != null ? Number(result.hoursWorked) : null;
      const hrs = hoursWorked ? `${Math.floor(hoursWorked)}h ${Math.round((hoursWorked % 1) * 60)}m worked` : "";
      const earlyNote = result.earlyLeave ? ` — ${result.earlyMinutes} min early` : "";
      const distInfo = opts?.distance != null ? ` (📍 ${opts.distance}m from ${branch?.name || "building"})` : "";
      showToast("success", `Checked out at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${distInfo}${hrs ? ` — ${hrs}` : ""}${earlyNote}`);
      loadRecords();
      notifyAttendanceEvent({
        employeeName, employeeId, type: "out", isException: result.earlyLeave,
        exceptionMinutes: result.earlyLeave ? result.earlyMinutes : 0, date: today, time: timeStr, branchName: branch?.name,
      });
    }
  }, [todayOutsideWork, todayRecord, scheduleSettings, workEndTime, earlyCheckoutReason, showToast, loadRecords, employeeName, employeeId, today, branch, resetCheckInFlow]);

  return { processing, setProcessing, handleClockIn, handleClockOut };
}
