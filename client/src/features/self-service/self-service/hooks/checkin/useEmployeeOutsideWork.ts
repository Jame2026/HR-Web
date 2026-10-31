import { useState, useEffect, useRef } from "react";
import { ownOutsideWorkTasks } from "@/features/self-service/self-service/services/selfServiceApi";
import type { OutsideWorkTask } from "../../types";
import { syncMultiDayOutsideWorkAttendance } from "@/features/operations/tasks/hooks/taskAttendanceSync";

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

    ownOutsideWorkTasks(employeeId)
      .catch(() => [] as any[])
      .then(async (list) => {
        const task =
          list.find((t) => t.work_status === "checked_in") ||
          list.find((t) => t.due_date === today || (t.work_checked_in_at && t.work_checked_in_at.startsWith(today))) ||
          list.find((t) => t.created_at && t.created_at.startsWith(today) && t.work_status !== "checked_out") ||
          null;

        setTodayOutsideWork(task);
        setActiveOutsideWork(task?.work_status === "checked_in" ? task : null);

        if (task?.work_checked_in_at && task.work_status === "checked_in") {
          const hasChanges = await syncMultiDayOutsideWorkAttendance(employeeId, timezoneRef.current);
          if (hasChanges && onSyncNeededRef.current) {
            onSyncNeededRef.current();
          }
        }
      });
  }, [employeeId, today]);

  return { activeOutsideWork, todayOutsideWork };
}
