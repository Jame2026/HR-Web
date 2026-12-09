import { useState, useRef, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";
import { useGeofenceCheckIn } from "./useGeofenceCheckIn";
import { useClockInOutActions } from "./useClockInOutActions";
import {
  needsAttendanceReason, readReasonRequired,
  type AttendanceReasonAction, type AttendanceReasonSchedule, type ShiftToday,
} from "../attendanceReason";

interface UseCheckInMutationsProps {
  employeeId: string;
  employeeName: string;
  autoStart?: boolean;
  autoCheckOut?: boolean;
  today: string;
  todayRecord: AttendanceRecord | null;
  loading: boolean;
  branch: BranchGeofence | null;
  branchLoading: boolean;
  todayOutsideWork: OutsideWorkTask | null;
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  loadRecords: () => Promise<void>;
  reasonSchedule: AttendanceReasonSchedule;
}

export function useCheckInMutations({
  employeeId,
  employeeName,
  autoStart,
  autoCheckOut,
  today,
  todayRecord,
  loading,
  branch,
  branchLoading,
  todayOutsideWork,
  isCheckedIn,
  isCheckedOut,
  loadRecords,
  reasonSchedule,
}: UseCheckInMutationsProps) {
  const [toast, setToast] = useState<{ type: string; message: string } | null>(null);
  const [reasonAction, setReasonAction] = useState<AttendanceReasonAction | null>(null);
  /** The server's own wording for the modal, so the employee sees the real shift and minutes. */
  const [reasonPrompt, setReasonPrompt] = useState<string | null>(null);
  const [shiftToday, setShiftToday] = useState<ShiftToday | null>(null);
  const actionInFlight = useRef(false);

  const showToast = useCallback((type: string, message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  // Ask the server for today's shift so the modal can open before submitting.
  const loadShiftToday = useCallback(async () => {
    try {
      const data = await api.get<ShiftToday>("/attendance/my-shift-today");
      setShiftToday(data);
      return data;
    } catch {
      // Non-fatal: the client estimate below still applies, and a 422 re-opens the modal.
      setShiftToday(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void loadShiftToday();
  }, [loadShiftToday, employeeId, today]);

  const openReason = useCallback((action: AttendanceReasonAction, message: string | null) => {
    setReasonAction(action);
    setReasonPrompt(message);
  }, []);

  const clockActions = useClockInOutActions({
    employeeId,
    employeeName,
    today,
    todayRecord,
    branch,
    todayOutsideWork,
    resetCheckInFlow: () => geofence.resetCheckInFlow(),
    showToast,
    loadRecords,
    onReasonRequired: (action, details, message) => {
      // The server disagreed with the client clock: reopen the modal with its message.
      openReason(action, message);
      if (details.minutesLate != null || details.minutesEarly != null) {
        showToast("error", message);
      }
    },
  });

  const geofence = useGeofenceCheckIn({
    branch,
    branchLoading,
    onWithinRange: async (dist, position) => { await clockActions.handleClockIn(dist, undefined, position); },
    showToast,
  });

  /**
   * Whether a reason is needed before this action. The server's answer wins when
   * it is known; otherwise the local estimate is used so the flow still works.
   */
  const reasonNeeded = useCallback((action: "in" | "out"): { needed: boolean; message: string | null } => {
    if (shiftToday) {
      if (!shiftToday.hasShift) return { needed: false, message: null };
      const state = action === "in" ? shiftToday.late : shiftToday.early;
      return { needed: state.required, message: state.message };
    }
    return { needed: needsAttendanceReason(action, reasonSchedule), message: null };
  }, [shiftToday, reasonSchedule]);

  const performAttendance = useCallback(async (action: "in" | "out", reason?: string) => {
    if (actionInFlight.current || loading || branchLoading) return;
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work assignment today. Please use Task Management to check in or out.");
      return;
    }
    if (action === "in" ? isCheckedIn || isCheckedOut : !todayRecord || isCheckedOut) return;
    if (!reason?.trim()) {
      const { needed, message } = reasonNeeded(action);
      if (needed) {
        openReason(action === "in" ? "late-in" : "early-out", message);
        return;
      }
    }

    actionInFlight.current = true;
    clockActions.setProcessing(true);
    try {
      const location = await geofence.verifyLocation(action === "in" ? "check in" : "check out");
      if (!location.allowed) return;
      // Recheck after the GPS lookup in case it crossed the late/early boundary.
      if (!reason?.trim()) {
        const { needed, message } = reasonNeeded(action);
        if (needed) {
          openReason(action === "in" ? "late-in" : "early-out", message);
          return;
        }
      }
      const saved = action === "in"
        ? await clockActions.handleClockIn(location.distance, reason, location.position)
        : await clockActions.handleClockOut({ distance: location.distance, reason, position: location.position });
      if (saved) {
        setReasonAction(null);
        setReasonPrompt(null);
        // The shift state moved; refresh so the next action is judged correctly.
        void loadShiftToday();
      }
    } catch (error) {
      const required = readReasonRequired(error);
      if (required) {
        openReason(required.action, required.message);
      } else {
        showToast("error", "Could not complete attendance. Please try again.");
      }
    } finally {
      actionInFlight.current = false;
      clockActions.setProcessing(false);
    }
  }, [loading, branchLoading, todayOutsideWork, todayRecord, isCheckedIn, isCheckedOut, reasonNeeded, openReason, showToast, geofence, clockActions, loadShiftToday]);

  const handleRequestClockIn = useCallback(() => performAttendance("in"), [performAttendance]);
  const handleConfirmClockIn = handleRequestClockIn;
  // Keep the legacy options argument compatible; every submission verifies its current location.
  const handleClockOut = useCallback((_opts?: { skipLocationCheck?: boolean }) => performAttendance("out"), [performAttendance]);
  const submitAttendanceReason = useCallback(async (reason: string) => {
    if (!reasonAction || actionInFlight.current) return;
    if (!reason.trim()) { showToast("error", "Please enter a reason."); return; }
    await performAttendance(reasonAction === "late-in" ? "in" : "out", reason.trim());
  }, [reasonAction, performAttendance, showToast]);
  const cancelAttendanceReason = useCallback(() => {
    if (!actionInFlight.current) {
      setReasonAction(null);
      setReasonPrompt(null);
    }
  }, []);

  useEffect(() => { setReasonAction(null); setReasonPrompt(null); }, [employeeId, today]);

  // Auto check-in handler when query param triggers
  const autoStartHandled = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStartHandled.current || loading || branchLoading || isCheckedIn || isCheckedOut) return;
    autoStartHandled.current = true;
    handleRequestClockIn();
  }, [autoStart, loading, branchLoading, isCheckedIn, isCheckedOut, handleRequestClockIn]);

  // Auto check-out handler when query param triggers
  const autoOutHandled = useRef(false);
  useEffect(() => {
    if (!autoCheckOut || autoOutHandled.current || loading || !isCheckedIn || isCheckedOut) return;
    autoOutHandled.current = true;
    handleClockOut();
  }, [autoCheckOut, loading, isCheckedIn, isCheckedOut, handleClockOut]);

  return {
    toast,
    clearToast,
    reasonAction,
    /** The server's message for the open modal, e.g. "You are 16 minutes late for your 8:00 AM shift…". */
    reasonPrompt,
    shiftToday,
    reloadShiftToday: loadShiftToday,
    submitAttendanceReason,
    cancelAttendanceReason,
    processing: clockActions.processing,
    checkInStep: geofence.checkInStep,
    checkInMessage: geofence.checkInMessage,
    checkInDistance: geofence.checkInDistance,
    checkInAccuracy: geofence.checkInAccuracy,
    verifyLocation: geofence.verifyLocation,
    handleRequestClockIn,
    handleConfirmClockIn,
    handleClockIn: handleRequestClockIn,
    handleClockOut,
    resetCheckInFlow: geofence.resetCheckInFlow,
  };
}
