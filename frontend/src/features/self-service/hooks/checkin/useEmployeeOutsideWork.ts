import { useState, useEffect, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import type { OutsideWorkTask } from "../../types";
import { syncMultiDayOutsideWorkAttendance } from "@/features/working-outside";

export function useEmployeeOutsideWork(
  employeeId: string,
  today: string,
  timezone: string,
  onAttendanceSyncNeeded?: () => void
) {
  const [activeOutsideWork, setActiveOutsideWork] = useState<OutsideWorkTask | null>(null);
  const [todayOutsideWork, setTodayOutsideWork] = useState<OutsideWorkTask | null>(null);
  const lastTaskFetchRef = useRef<{ empId: string; date: string }>({ empId: "", date: "" });
  const timezoneRef = useRef(timezone);
  timezoneRef.current = timezone;
  const onSyncNeededRef = useRef(onAttendanceSyncNeeded);
  onSyncNeededRef.current = onAttendanceSyncNeeded;

  useEffect(() => {
    if (!employeeId) return;
    if (lastTaskFetchRef.current.empId === employeeId && lastTaskFetchRef.current.date === today) {
      return;
    }
    lastTaskFetchRef.current = { empId: employeeId, date: today };

    let cancelled = false;
    void (async () => {
      try {
        const data = await api.get<Array<OutsideWorkTask & { work_date?: string | null; created_at?: string | null }>>(
          `/working-outside?employeeId=${encodeURIComponent(employeeId)}`
        );
        if (cancelled) return;
        const list = data.map((record) => ({ ...record, due_date: record.work_date }));

        const isActiveToday = (t: any) =>
          t.work_status === "checked_in" &&
          (t.due_date === today ||
            (t.work_checked_in_at && t.work_checked_in_at.startsWith(today)) ||
            (t.created_at && t.created_at.startsWith(today)));
        const task =
          list.find((t) => isActiveToday(t)) ||
          list.find((t) => t.due_date === today || (t.work_checked_in_at && t.work_checked_in_at.startsWith(today))) ||
          list.find((t) => t.created_at && t.created_at.startsWith(today) && t.work_status !== "checked_out") ||
          null;

        setTodayOutsideWork(task);
        setActiveOutsideWork(task?.work_status === "checked_in" ? task : null);

        if (task?.work_checked_in_at && task.work_status === "checked_in") {
          const hasChanges = await syncMultiDayOutsideWorkAttendance(employeeId, timezoneRef.current);
          if (!cancelled && hasChanges && onSyncNeededRef.current) {
            onSyncNeededRef.current();
          }
        }
      } catch (error) {
        if (!cancelled) console.error("Failed to load outside-work status", error);
      }
    })();
    return () => { cancelled = true; };
  }, [employeeId, today]);

  return { activeOutsideWork, todayOutsideWork };
}
