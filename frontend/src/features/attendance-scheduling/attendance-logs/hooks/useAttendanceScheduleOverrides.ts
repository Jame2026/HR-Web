import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "@/components/Toast";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { buildAvailableShiftList } from "@/features/attendance-scheduling/monthly-schedule/matrixShiftHelper";
import type { ManagedShift } from "../components/shifts-manager/types";
import type { ScheduleTemplate } from "../../schedule-templates/types";
import type { AttendanceScheduleOverride } from "../types";
import { attendanceCache } from "../services/attendanceCacheService";
import {
  setScheduleMatrixOverride,
  type ScheduleOverrideAction,
  type ScheduleOverrideRequest,
} from "../services/attendanceSettingsService";

interface UseAttendanceScheduleOverridesParams {
  shifts: ManagedShift[];
  templates: ScheduleTemplate[];
  overrides: AttendanceScheduleOverride[];
  setScheduleOverrides: React.Dispatch<React.SetStateAction<AttendanceScheduleOverride[]>>;
}

export function useAttendanceScheduleOverrides({
  shifts,
  templates,
  overrides,
  setScheduleOverrides,
}: UseAttendanceScheduleOverridesParams) {
  const $ui = useAppUiText();
  const availableShifts = useMemo(() => buildAvailableShiftList(shifts, templates), [shifts, templates]);

  const saving = useRef(new Set<string>());
  const [pending, setPending] = useState<AttendanceScheduleOverride[]>([]);
  const scheduleOverrides = useMemo(() => {
    if (!pending.length) return overrides;
    const retained = overrides.filter(row => !pending.some(change =>
      change.employee_id === row.employee_id && change.date === row.date.slice(0, 10)));
    return retained.concat(pending.filter(change => change.state !== "clear"));
  }, [overrides, pending]);

  const updateScheduleOverride = useCallback(async (
    employeeId: string,
    date: string,
    action: ScheduleOverrideAction
  ) => {
    const key = employeeId + "_" + date;
    if (saving.current.has(key)) {
      toast($ui("Error"), $ui("Saving..."), "error");
      return;
    }
    saving.current.add(key);
    const change: AttendanceScheduleOverride = {
      employee_id: employeeId, date, state: action.kind,
      shift_id: action.kind === "shift" ? action.shiftId : null,
    };
    setPending(rows => [...rows, change]);
    const request: ScheduleOverrideRequest = action.kind === "shift"
      ? { employeeId, date, kind: "shift", shiftId: action.shiftId }
      : { employeeId, date, kind: action.kind };

    try {
      const saved = await setScheduleMatrixOverride(request);
      setScheduleOverrides((prev) => {
        const next = prev.filter((row) => !(row.employee_id === employeeId && row.date.slice(0, 10) === date));
        if (saved && saved.state !== "clear") next.push(saved);
        return next;
      });
      attendanceCache.invalidateAttendance();
      toast($ui("Success"), $ui("Schedule updated"), "success");
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : $ui("Failed to update schedule");
      toast($ui("Error"), message, "error");
    } finally {
      saving.current.delete(key);
      setPending(rows => rows.filter(row => row !== change));
    }
  }, [$ui, setScheduleOverrides]);

  return { scheduleOverrides, availableShifts, updateScheduleOverride };
}
