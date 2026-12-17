import { useState, useEffect, useRef } from "react";
import {
  getOrFetchScheduleTemplates,
  getOrFetchShifts,
} from "@/features/attendance-scheduling";
import type { ScheduleTemplate } from "@/features/attendance-scheduling";
import type { ManagedShift } from "@/features/attendance-scheduling";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

type AssignedShift = { start_time: string; end_time: string; name: string };

const shiftSnapshotKey = (employeeId: string, today: string) => `shift:${employeeId}:${today}`;
const SCHEDULE_TEMPLATES_SNAPSHOT_KEY = "schedule-templates";
const SHIFTS_SNAPSHOT_KEY = "shifts";

export function useEmployeeShiftAssignment(employeeId: string, today: string) {
  const [assignedShift, setAssignedShift] = useState<AssignedShift | null>(() =>
    employeeId ? readSessionSnapshot<AssignedShift | null>(shiftSnapshotKey(employeeId, today)) ?? null : null
  );
  const [scheduleTemplates, setScheduleTemplates] = useState<ScheduleTemplate[]>(
    () => readSessionSnapshot<ScheduleTemplate[]>(SCHEDULE_TEMPLATES_SNAPSHOT_KEY) ?? []
  );
  const [shifts, setShifts] = useState<ManagedShift[]>(
    () => readSessionSnapshot<ManagedShift[]>(SHIFTS_SNAPSHOT_KEY) ?? []
  );
  const lastShiftFetchRef = useRef<{ empId: string; date: string }>({ empId: "", date: "" });

  useEffect(() => {
    if (!employeeId) return;
    if (lastShiftFetchRef.current.empId === employeeId && lastShiftFetchRef.current.date === today) {
      return;
    }
    lastShiftFetchRef.current = { empId: employeeId, date: today };
    const key = shiftSnapshotKey(employeeId, today);
    const cached = readSessionSnapshot<AssignedShift | null>(key);
    if (cached !== undefined) setAssignedShift(cached);

    asResult(api.get<any[]>("/attendance/my-shifts"))
      .then(({ data, error }) => {
        if (error) return;
        const list = (data as any[]) || [];
        const match = list.find((a) => a.shift && a.shift.shift_date === today && !a.shift.deleted_at);
        const next: AssignedShift | null = match?.shift
          ? {
              start_time: match.shift.start_time.substring(0, 5),
              end_time: match.shift.end_time.substring(0, 5),
              name: match.shift.name,
            }
          : null;
        writeSessionSnapshot(key, next);
        setAssignedShift(next);
      });
  }, [employeeId, today]);

  useEffect(() => {
    Promise.all([getOrFetchScheduleTemplates(), getOrFetchShifts()]).then(([tmpls, shfts]) => {
      writeSessionSnapshot(SCHEDULE_TEMPLATES_SNAPSHOT_KEY, tmpls);
      writeSessionSnapshot(SHIFTS_SNAPSHOT_KEY, shfts);
      setScheduleTemplates(tmpls);
      setShifts(shfts);
    });
  }, []);

  return { assignedShift, scheduleTemplates, shifts };
}
