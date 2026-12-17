import { useState, useEffect, useRef, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { OutsideWorkTask } from "../../types";
import { syncMultiDayOutsideWorkAttendance } from "@/features/working-outside";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

const outsideWorkSnapshotKey = (employeeId: string, today: string) => `outside-work:${employeeId}:${today}`;

type OutsideWorkApiRecord = OutsideWorkTask & { work_date?: string | null; created_at?: string | null };

function pickOutsideWorkForToday(
  records: OutsideWorkApiRecord[],
  today: string,
): OutsideWorkTask | null {
  const list = records.map((record) => ({ ...record, due_date: record.work_date }));
  const isActiveToday = (task: OutsideWorkApiRecord & { due_date?: string | null }) =>
    task.work_status === "checked_in" &&
    (task.due_date === today ||
      Boolean(task.work_checked_in_at?.startsWith(today)) ||
      Boolean(task.created_at?.startsWith(today)));

  return (
    list.find((task) => isActiveToday(task)) ||
    list.find((task) => task.due_date === today || Boolean(task.work_checked_in_at?.startsWith(today))) ||
    list.find((task) => Boolean(task.created_at?.startsWith(today)) && task.work_status !== "checked_out") ||
    null
  );
}

export function useEmployeeOutsideWork(
  employeeId: string,
  today: string,
  timezone: string,
  onAttendanceSyncNeeded?: () => void
) {
  const [initialTask] = useState(() =>
    employeeId ? readSessionSnapshot<OutsideWorkTask | null>(outsideWorkSnapshotKey(employeeId, today)) ?? null : null
  );
  const [activeOutsideWork, setActiveOutsideWork] = useState<OutsideWorkTask | null>(
    () => (initialTask?.work_status === "checked_in" ? initialTask : null)
  );
  const [todayOutsideWork, setTodayOutsideWork] = useState<OutsideWorkTask | null>(initialTask);
  const lastTaskFetchRef = useRef<{ empId: string; date: string }>({ empId: "", date: "" });
  const timezoneRef = useRef(timezone);
  timezoneRef.current = timezone;
  const onSyncNeededRef = useRef(onAttendanceSyncNeeded);
  onSyncNeededRef.current = onAttendanceSyncNeeded;

  const refreshOutsideWork = useCallback(async () => {
    if (!employeeId) return;
    try {
      const data = await api.get<OutsideWorkApiRecord[]>(
        `/working-outside?employeeId=${encodeURIComponent(employeeId)}`
      );
      const task = pickOutsideWorkForToday(data, today);
      writeSessionSnapshot(outsideWorkSnapshotKey(employeeId, today), task);
      setTodayOutsideWork(task);
      setActiveOutsideWork(task?.work_status === "checked_in" ? task : null);

      if (task?.work_checked_in_at && task.work_status === "checked_in") {
        const hasChanges = await syncMultiDayOutsideWorkAttendance(employeeId, timezoneRef.current);
        if (hasChanges) {
          onSyncNeededRef.current?.();
        }
      }
    } catch (error) {
      console.error("Failed to load outside-work status", error);
    }
  }, [employeeId, today]);

  useEffect(() => {
    if (!employeeId) return;
    if (lastTaskFetchRef.current.empId === employeeId && lastTaskFetchRef.current.date === today) {
      return;
    }
    lastTaskFetchRef.current = { empId: employeeId, date: today };
    void refreshOutsideWork();
  }, [employeeId, today, refreshOutsideWork]);

  return { activeOutsideWork, todayOutsideWork, refreshOutsideWork };
}
