import { useState, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { notifyAttendanceEvent } from "@/lib/attendanceNotify";
import { readReasonRequired, type AttendanceReasonAction, type ReasonRequiredDetails } from "../attendanceReason";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";

interface ClockInResponse {
  time: string;
  rawLateMinutes: number;
  shiftStart: string;
  hasShift: boolean;
  record: { status: string; late_minutes: number | null };
}

interface ClockOutResponse {
  time: string;
  earlyMinutes: number;
  earlyLeave: boolean;
  hoursWorked: number | string | null;
  shiftEnd: string;
}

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
  refreshOutsideWork?: () => Promise<void>;
  onReasonRequired?: (action: AttendanceReasonAction, details: ReasonRequiredDetails, message: string) => void;
}

function hasOpenOutsideTask(task: OutsideWorkTask | null): boolean {
  if (!task) return false;
  return task.work_status !== "checked_out";
}

function formatClockInLateMessage(isLate: boolean, lateMinutes: number, rawLateMinutes: number): string {
  if (isLate) return ` — Late by ${lateMinutes}m`;
  if (rawLateMinutes > 0) return " — On time (within the grace period)";
  return " — On time!";
}

function formatWorkedHoursSuffix(hoursWorkedValue: number | string | null): string {
  if (hoursWorkedValue == null) return "";
  const numericHours = Number(hoursWorkedValue);
  if (!numericHours) return "";
  return ` — ${Math.floor(numericHours)}h ${Math.round((numericHours % 1) * 60)}m worked`;
}

function formatDistanceSuffix(distance: number | null | undefined, branchName?: string): string {
  if (distance == null) return "";
  return ` (📍 ${distance}m from ${branchName || "building"})`;
}

function buildCheckInPayload(reason?: string, position?: GeolocationPosition): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const trimmedReason = reason?.trim();
  if (trimmedReason) {
    payload.lateReason = trimmedReason;
  }
  if (position) {
    payload.latitude = position.coords.latitude;
    payload.longitude = position.coords.longitude;
  }
  return payload;
}

function buildCheckOutPayload(opts?: { reason?: string; position?: GeolocationPosition }): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const trimmedReason = opts?.reason?.trim();
  if (trimmedReason) {
    payload.earlyReason = trimmedReason;
  }
  if (opts?.position) {
    payload.latitude = opts.position.coords.latitude;
    payload.longitude = opts.position.coords.longitude;
    payload.accuracy = opts.position.coords.accuracy;
    payload.timestamp = opts.position.timestamp;
    payload.closeOutsideSession = true;
  }
  return payload;
}

export function useClockInOutActions({
  employeeId,
  employeeName,
  today,
  todayRecord,
  branch,
  todayOutsideWork,
  resetCheckInFlow,
  showToast,
  loadRecords,
  refreshOutsideWork,
  onReasonRequired,
}: Readonly<UseClockInOutActionsProps>) {
  const [processing, setProcessing] = useState(false);
  const clockInInFlight = useRef(false);

  const reportClockFailure = useCallback((error: unknown, fallbackMessage: string) => {
    const required = readReasonRequired(error);
    if (required) {
      onReasonRequired?.(required.action, required.details, required.message);
      return;
    }
    const message = error instanceof Error ? error.message : fallbackMessage;
    showToast("error", message);
  }, [onReasonRequired, showToast]);

  const handleClockIn = useCallback(async (distance?: number | null, reason?: string, position?: GeolocationPosition) => {
    if (clockInInFlight.current) return false;
    clockInInFlight.current = true;
    try {
      if (hasOpenOutsideTask(todayOutsideWork)) {
        showToast("error", "You have an outside work task today. Please check in via Task Management.");
        return false;
      }

      const result = await api.post<ClockInResponse>("/attendance/check-in", buildCheckInPayload(reason, position));
      setProcessing(false);
      resetCheckInFlow();

      const isLate = result.record.status === "late";
      const lateMinutes = result.record.late_minutes || 0;
      const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const lateMessage = formatClockInLateMessage(isLate, lateMinutes, result.rawLateMinutes);
      const distInfo = formatDistanceSuffix(distance, branch?.name);
      showToast("success", `Checked in at ${nowLabel}${distInfo}${lateMessage}`);

      await loadRecords(false, true);
      void notifyAttendanceEvent({
        employeeName,
        employeeId,
        type: "in",
        isException: isLate,
        exceptionMinutes: isLate ? lateMinutes : 0,
        date: today,
        time: result.time,
        branchName: branch?.name,
      }).catch(() => undefined);
      return true;
    } catch (error) {
      setProcessing(false);
      resetCheckInFlow();
      reportClockFailure(error, "Failed to check in. Please try again.");
      return false;
    } finally {
      clockInInFlight.current = false;
    }
  }, [todayOutsideWork, resetCheckInFlow, showToast, reportClockFailure, loadRecords, employeeName, employeeId, today, branch]);

  const handleClockOut = useCallback(async (opts?: { distance?: number | null; reason?: string; position?: GeolocationPosition }) => {
    if (!todayRecord) return false;
    setProcessing(true);
    try {
      const result = await api.post<ClockOutResponse>("/attendance/check-out", buildCheckOutPayload(opts));
      setProcessing(false);
      resetCheckInFlow();

      const nowLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const distInfo = formatDistanceSuffix(opts?.distance, branch?.name);
      const hrs = formatWorkedHoursSuffix(result.hoursWorked);
      const earlyNote = result.earlyLeave ? ` — ${result.earlyMinutes} min early` : "";
      showToast("success", `Checked out at ${nowLabel}${distInfo}${hrs}${earlyNote}`);

      await Promise.all([loadRecords(false, true), refreshOutsideWork?.()]);
      void notifyAttendanceEvent({
        employeeName,
        employeeId,
        type: "out",
        isException: result.earlyLeave,
        exceptionMinutes: result.earlyLeave ? result.earlyMinutes : 0,
        date: today,
        time: result.time,
        branchName: branch?.name,
      }).catch(() => undefined);
      return true;
    } catch (error) {
      setProcessing(false);
      resetCheckInFlow();
      reportClockFailure(error, "Failed to check out. Please try again.");
      return false;
    }
  }, [todayRecord, resetCheckInFlow, showToast, reportClockFailure, loadRecords, refreshOutsideWork, employeeName, employeeId, today, branch]);

  return { processing, setProcessing, handleClockIn, handleClockOut };
}
