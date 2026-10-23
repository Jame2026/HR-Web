import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { todayYMD, zonedParts } from "@/lib/date";
import { getScheduleForDate } from "@/lib/workSchedule";
import { useAuth } from "@/context/AuthContext";
import { sendPushNotificationSafe } from "@/lib/pushNotify";
import { getCurrentUserEmployee } from "@/services/currentUserEmployee";
import { syncMultiDayOutsideWorkAttendance } from "@/features/operations/tasks/hooks/taskAttendanceSync";
import { getCachedSystemScheduleSettings, getCachedSystemSettingsRows } from "@/services/systemSettingsCache";
import type { BranchGeofence, GeofenceAlertState } from "./types";
import { computeShiftEndMinutes, resolveAutoCheckoutThreshold, formatMinToLabel } from "./geofenceScheduleUtils";
import { executeAutoCheckout } from "./geofenceAutoCheckout";
import { handleGeofenceLocationUpdate } from "./geofenceLocationTracker";

export function useGeofenceAttendance() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [alertState, setAlertState] = useState<GeofenceAlertState | null>(null);

  const alertedModesRef = useRef<Set<string>>(new Set());
  const watchIdRef = useRef<number | null>(null);
  const autoCheckedOutRef = useRef(false);
  const geoPresenceRef = useRef<"inside" | "outside" | null>(null);
  const isCheckingRef = useRef(false);

  const dismissAlert = useCallback(() => setAlertState(null), []);
  const navigateAlert = useCallback((link: string) => {
    setAlertState(null);
    navigate(link);
  }, [navigate]);

  useEffect(() => {
    if (!user?.email) return;
    if (location.pathname.startsWith("/self-service")) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const checkAttendance = async () => {
      if (cancelled || isCheckingRef.current || location.pathname.startsWith("/self-service")) return;
      isCheckingRef.current = true;
      const today = todayYMD();
      const dedupeKey = (m: string) => `att_alert_${m}_${user.id}_${today}`;

      try {
        const employee = await getCurrentUserEmployee(user.email);
        if (cancelled || !employee) return;

        const mainBranch = employee.branches;
        const site = employee.work_locations;
        const branch: BranchGeofence = {
          name: site?.name ? `${site.name} (${mainBranch?.name || "Site"})` : mainBranch?.name || "Office",
          latitude: site?.latitude ?? mainBranch?.latitude ?? null,
          longitude: site?.longitude ?? mainBranch?.longitude ?? null,
          geofence_radius_m: site?.geofence_radius_m ?? mainBranch?.geofence_radius_m ?? 100,
          work_start_time: site?.work_start_time || mainBranch?.work_start_time || null,
          work_end_time: site?.work_end_time || mainBranch?.work_end_time || null,
          break_start_time: site?.break_start_time || null,
          break_end_time: site?.break_end_time || null,
        };

        const employeeName = `${employee.last_name || ""} ${employee.first_name || ""}`.trim() || user.email || "Employee";

        // Query outside tasks, shift assignments, and today's attendance record in parallel
        const [outsideTasksRes, shiftAssignmentsRes, todayRecordRes] = await Promise.all([
          supabase.from("tasks").select("id, due_date, work_status, work_checked_in_at, created_at").eq("assigned_to", employee.id).eq("is_outside_work", true).is("deleted_at", null),
          supabase.from("shift_assignments").select("id, shift:shifts(id, start_time, end_time, shift_date, deleted_at)").eq("employee_id", employee.id).is("deleted_at", null),
          supabase.from("attendance_records").select("id, clock_in, clock_out, notes").eq("employee_id", employee.id).eq("date", today).maybeSingle(),
        ]);
        if (cancelled) return;

        const todayRecord = todayRecordRes.data;
        const hasClockedIn = !!todayRecord?.clock_in;
        const hasClockedOut = !!todayRecord?.clock_out;

        // Shift complete: shut off GPS to save battery and CPU
        if (hasClockedIn && hasClockedOut) {
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          return;
        }

        const hasShiftToday = (shiftAssignmentsRes.data || []).some((a: any) => a.shift?.shift_date === today && !a.shift.deleted_at);
        if (hasShiftToday) return;

        const scheduleSettings = await getCachedSystemScheduleSettings();
        if (!getScheduleForDate(scheduleSettings)) return;

        const hasOutsideToday = (outsideTasksRes.data || []).some((t) => t.work_status === "checked_in" || (t.due_date === today && t.work_status !== "checked_out"));
        if (hasOutsideToday) await syncMultiDayOutsideWorkAttendance(employee.id, scheduleSettings.timezone);

        const nowZ = zonedParts(new Date(), scheduleSettings.timezone);
        const endMinutes = computeShiftEndMinutes(branch, scheduleSettings);
        const scheduleRows = await getCachedSystemSettingsRows();
        const { isAutoCheckoutEnabled, thresholdMin } = resolveAutoCheckoutThreshold(employee.branch_id, endMinutes, scheduleRows);

        // 1. AUTO CHECKOUT (Trigger if threshold exceeded)
        if (isAutoCheckoutEnabled && hasClockedIn && !hasClockedOut && nowZ.minutesOfDay >= thresholdMin && !autoCheckedOutRef.current && !localStorage.getItem(dedupeKey("auto_checkout"))) {
          autoCheckedOutRef.current = true;
          localStorage.setItem(dedupeKey("auto_checkout"), "1");
          const alert = await executeAutoCheckout({ todayRecord, today, autoCheckoutThresholdMin: thresholdMin, endMinutes, scheduleSettings, branch });
          setAlertState(alert);
          return;
        }

        // 2. CHECK-OUT TIME REMINDER (Once per day at shift end time)
        if (hasClockedIn && !hasClockedOut && nowZ.minutesOfDay >= endMinutes && nowZ.minutesOfDay < thresholdMin && !alertedModesRef.current.has("checkout_time") && !localStorage.getItem(dedupeKey("checkout_time"))) {
          alertedModesRef.current.add("checkout_time");
          localStorage.setItem(dedupeKey("checkout_time"), "1");
          const shiftEndLabel = formatMinToLabel(endMinutes);
          const title = `Check-out Reminder (${shiftEndLabel})`;
          const msg = `Scheduled shift ended at ${shiftEndLabel}. Please remember to clock out.`;
          setAlertState({ branchName: branch?.name, mode: "checkout", title, message: msg });
          sendPushNotificationSafe({ title, body: msg, data: { link: "/self-service?tab=checkin&quickCheckOut=1" } });
        }

        // 3. LOW-POWER GEOLOCATION PRESENCE TRACKING
        if (!hasOutsideToday && branch.latitude && branch.longitude && typeof navigator !== "undefined" && navigator.geolocation && !watchIdRef.current) {
          const onLocation = (coords: { latitude: number; longitude: number }) => {
            handleGeofenceLocationUpdate({
              coords,
              branch,
              employeeName,
              employeeId: employee.id,
              hasClockedIn,
              hasClockedOut,
              timezone: scheduleSettings.timezone,
              dedupeKey,
              alertedModes: alertedModesRef.current,
              geoPresence: geoPresenceRef,
              onAlert: setAlertState,
              onClearAlert: () => setAlertState((c) => (c?.mode === "returned_notice" ? null : c)),
              onNavigate: navigate,
            });
          };

          // Battery/CPU-friendly geolocation watch: low accuracy (cell/wifi ~100m) & 60s position cache
          const geoOptions = { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 };
          navigator.geolocation.getCurrentPosition((pos) => onLocation(pos.coords), () => {}, geoOptions);
          watchIdRef.current = navigator.geolocation.watchPosition((pos) => onLocation(pos.coords), () => {}, geoOptions);
        }
      } catch (err) {
        console.error("Geofence check error:", err);
      } finally {
        isCheckingRef.current = false;
      }
    };

    checkAttendance();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") checkAttendance();
    }, 300000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [user?.id, user?.email, navigate, location.pathname]);

  return { alertState, dismissAlert, navigateAlert };
}
