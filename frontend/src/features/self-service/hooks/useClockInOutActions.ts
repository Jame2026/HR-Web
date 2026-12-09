import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { notifyAttendanceEvent } from "@/lib/attendanceNotify";
import { readReasonRequired, type AttendanceReasonAction, type ReasonRequiredDetails } from "../attendanceReason";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";

interface UseClockInOutActionsProps {
  employeeId: string;
  employeeName: string;
  today: string;
  todayRecord: AttendanceRecord | null;
  branch: BranchGeofence | null;
  todayOutsideWork: OutsideWorkTask | null;
  resetCheckInFlow: () => void;
  showToast: (type: string, message: string) => void;
  loadRecords: (isInitial?: boolean, force?: boolean) => Promise<void>;
  /** Opens the reason modal when the server demands a reason the client did not predict. */
  onReasonRequired?: (action: AttendanceReasonAction, details: ReasonRequiredDetails, message: string) => void;
}

export function useClockInOutActions({
  employeeId, employeeName, today, todayRecord, branch, todayOutsideWork,
  resetCheckInFlow, showToast, loadRecords, onReasonRequired,
}: UseClockInOutActionsProps) {
  const [processing, setProcessing] = useState(false);
  const clockInInFlight = useRef(false);

  const handleClockIn = useCallback(async (distance?: number | null, reason?: string, position?: GeolocationPosition) => {
    if (clockInInFlight.current) return false;
    clockInInFlight.current = true;
    try {
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work task today. Please check in via Task Management.");
      return false;
    }
    // The server takes the time from its own clock and decides status and late minutes.
    // The reason travels in its own field so the server can store it in `late_reason`.
    let result: {
      time: string; rawLateMinutes: number; shiftStart: string; hasShift: boolean;
      record: { status: string; late_minutes: number | null };
    } | null = null;
    let error: unknown = null;
    try {
      result = await api.post("/attendance/check-in", {
        ...(reason?.trim() ? { lateReason: reason.trim() } : {}),
        ...(position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : {}),
      });
    } catch (err) {
      error = err;
    }
    setProcessing(false);
    resetCheckInFlow();
    if (error) {
      // A 422 means the server wants a reason: reopen the modal instead of failing silently.
      const required = readReasonRequired(error);
      if (required) {
        onReasonRequired?.(required.action, required.details, required.message);
        return false;
      }
      const message = error instanceof Error ? error.message : "Failed to check in. Please try again.";
      showToast("error", message);
      return false;
    } else if (result) {
      const timeStr = result.time;
      const rawLateMinutes = result.rawLateMinutes;
      const isLate = result.record.status === "late";
      const lateMinutes = result.record.late_minutes || 0;
      const now = new Date();
      const lateMessage = isLate
        ? ` — Late by ${lateMinutes}m`
        : rawLateMinutes > 0
        ? ` — On time (within the grace period)`
        : " — On time!";
      const distInfo = distance != null ? ` (📍 ${distance}m from ${branch?.name || "building"})` : "";
      showToast("success", `Checked in at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${distInfo}${lateMessage}`);
      await loadRecords(false, true);
      notifyAttendanceEvent({
        employeeName, employeeId, type: "in", isException: isLate,
        exceptionMinutes: isLate ? lateMinutes : 0, date: today, time: timeStr, branchName: branch?.name,
      });
      return true;
    }
    } finally {
      clockInInFlight.current = false;
    }
  }, [todayOutsideWork, resetCheckInFlow, showToast, loadRecords, employeeName, employeeId, today, branch, onReasonRequired]);

  const handleClockOut = useCallback(async (opts?: { distance?: number | null; reason?: string; position?: GeolocationPosition }) => {
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work assignment today. Please check out via Task Management.");
      return false;
    }
    if (!todayRecord) return false;
    const now = new Date();
    setProcessing(true);
    // The server records the time, early-leave minutes and hours worked.
    let result: {
      time: string; earlyMinutes: number; earlyLeave: boolean; hoursWorked: number | string | null; shiftEnd: string;
    } | null = null;
    let error: unknown = null;
    try {
      result = await api.post("/attendance/check-out", {
        ...(opts?.reason?.trim() ? { earlyReason: opts.reason.trim() } : {}),
        ...(opts?.position ? {
          latitude: opts.position.coords.latitude,
          longitude: opts.position.coords.longitude,
          accuracy: opts.position.coords.accuracy,
          timestamp: opts.position.timestamp,
        } : {}),
      });
    } catch (err) {
      error = err;
    }

    setProcessing(false);
    resetCheckInFlow();
    if (error) {
      const required = readReasonRequired(error);
      if (required) {
        onReasonRequired?.(required.action, required.details, required.message);
        return false;
      }
      const message = error instanceof Error ? error.message : "Failed to check out. Please try again.";
      showToast("error", message);
      return false;
    } else if (result) {
      const timeStr = result.time;
      const hoursWorked = result.hoursWorked != null ? Number(result.hoursWorked) : null;
      const hrs = hoursWorked ? `${Math.floor(hoursWorked)}h ${Math.round((hoursWorked % 1) * 60)}m worked` : "";
      const earlyNote = result.earlyLeave ? ` — ${result.earlyMinutes} min early` : "";
      const distInfo = opts?.distance != null ? ` (📍 ${opts.distance}m from ${branch?.name || "building"})` : "";
      showToast("success", `Checked out at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}${distInfo}${hrs ? ` — ${hrs}` : ""}${earlyNote}`);
      await loadRecords(false, true);
      notifyAttendanceEvent({
        employeeName, employeeId, type: "out", isException: result.earlyLeave,
        exceptionMinutes: result.earlyLeave ? result.earlyMinutes : 0, date: today, time: timeStr, branchName: branch?.name,
      });
      return true;
    }
  }, [todayOutsideWork, todayRecord, showToast, loadRecords, employeeName, employeeId, today, branch, resetCheckInFlow, onReasonRequired]);

  return { processing, setProcessing, handleClockIn, handleClockOut };
}
