import { useState, useRef, useEffect, useCallback } from "react";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask } from "../types";
import { useGeofenceCheckIn } from "./useGeofenceCheckIn";
import { useClockInOutActions } from "./useClockInOutActions";
import { needsAttendanceReason, type AttendanceReasonAction, type AttendanceReasonSchedule } from "../attendanceReason";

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
  const actionInFlight = useRef(false);

  const showToast = useCallback((type: string, message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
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
  });

  const geofence = useGeofenceCheckIn({
    branch,
    branchLoading,
    onWithinRange: async (dist, position) => { await clockActions.handleClockIn(dist, undefined, position); },
    showToast,
  });

  const performAttendance = useCallback(async (action: "in" | "out", reason?: string) => {
    if (actionInFlight.current || loading || branchLoading) return;
    if (todayOutsideWork && todayOutsideWork.work_status !== "checked_out") {
      showToast("error", "You have an outside work assignment today. Please use Task Management to check in or out.");
      return;
    }
    if (action === "in" ? isCheckedIn || isCheckedOut : !todayRecord || isCheckedOut) return;
    if (needsAttendanceReason(action, reasonSchedule) && !reason?.trim()) {
      setReasonAction(action === "in" ? "late-in" : "early-out");
      return;
    }

    actionInFlight.current = true;
    clockActions.setProcessing(true);
    try {
      const location = await geofence.verifyLocation(action === "in" ? "check in" : "check out");
      if (!location.allowed) return;
      // Recheck after GPS lookup in case it crossed the late-arrival boundary.
      if (needsAttendanceReason(action, reasonSchedule) && !reason?.trim()) {
        setReasonAction(action === "in" ? "late-in" : "early-out");
        return;
      }
      const saved = action === "in"
        ? await clockActions.handleClockIn(location.distance, reason, location.position)
        : await clockActions.handleClockOut({ distance: location.distance, reason, position: location.position });
      if (saved) setReasonAction(null);
    } catch {
      showToast("error", "Could not complete attendance. Please try again.");
    } finally {
      actionInFlight.current = false;
      clockActions.setProcessing(false);
    }
  }, [loading, branchLoading, todayOutsideWork, todayRecord, isCheckedIn, isCheckedOut, reasonSchedule, showToast, geofence, clockActions]);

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
    if (!actionInFlight.current) setReasonAction(null);
  }, []);

  useEffect(() => { setReasonAction(null); }, [employeeId, today]);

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
