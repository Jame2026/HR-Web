import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  getOrFetchScheduleTemplates,
  getOrFetchShifts,
} from "@/features/time-attendance/attendance/utils/scheduleDisplayUtils";
import type { ScheduleTemplate } from "@/features/time-attendance/attendance/components/schedule-templates/types";
import type { ManagedShift } from "@/features/time-attendance/attendance/components/shifts-manager/types";

export function useEmployeeShiftAssignment(employeeId: string, today: string) {
  const [assignedShift, setAssignedShift] = useState<{ start_time: string; end_time: string; name: string } | null>(null);
  const [scheduleTemplates, setScheduleTemplates] = useState<ScheduleTemplate[]>([]);
  const [shifts, setShifts] = useState<ManagedShift[]>([]);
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

  useEffect(() => {
    Promise.all([getOrFetchScheduleTemplates(), getOrFetchShifts()]).then(([tmpls, shfts]) => {
      setScheduleTemplates(tmpls);
      setShifts(shfts);
    });
  }, []);

  return { assignedShift, scheduleTemplates, shifts };
}
