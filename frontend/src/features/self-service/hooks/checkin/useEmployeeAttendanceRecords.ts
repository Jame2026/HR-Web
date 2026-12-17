import { useState, useEffect, useCallback, useRef } from "react";
import { addDaysYMD } from "@/lib/date";
import type { AttendanceRecord } from "../../types";
import { asResult } from "@/shared/api/recordLookups";
import { ownAttendance } from "@/features/self-service/api/selfServiceApi";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

const POLL_MS = 30_000;

type AttendanceSnapshot = { records: AttendanceRecord[]; todayRecord: AttendanceRecord | null };

const attendanceSnapshotKey = (employeeId: string, today: string) => `attendance:${employeeId}:${today}`;

export function useEmployeeAttendanceRecords(employeeId: string, today: string) {
  const [initialSnapshot] = useState(() =>
    employeeId ? readSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today)) : undefined
  );
  const [records, setRecords] = useState<AttendanceRecord[]>(() => initialSnapshot?.records ?? []);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(() => initialSnapshot?.todayRecord ?? null);
  const [loading, setLoading] = useState(() => !initialSnapshot);
  const hasLoadedOnce = useRef(Boolean(initialSnapshot));

  const inFlightAttendancePromise = useRef<Promise<any> | null>(null);
  const lastAttendanceFetchRef = useRef<{ key: string; time: number }>({ key: "", time: 0 });

  const loadRecords = useCallback(
    async (isInitial = false, force = false) => {
      if (!employeeId) return;
      const fetchKey = `${employeeId}_${today}`;
      if (
        !isInitial &&
        !force &&
        lastAttendanceFetchRef.current.key === fetchKey &&
        Date.now() - lastAttendanceFetchRef.current.time < 5000
      ) {
        return;
      }
      if (inFlightAttendancePromise.current) {
        await inFlightAttendancePromise.current;
        return;
      }

      if (isInitial && !hasLoadedOnce.current) {
        setLoading(true);
      }

      inFlightAttendancePromise.current = (async () => {
        try {
          const fromDate = addDaysYMD(today, -30);
          const { data } = await asResult(ownAttendance(fromDate));

          const all = data || [];
          const nextTodayRecord = all.find((r) => r.date === today) || null;
          setRecords(all);
          setTodayRecord(nextTodayRecord);
          writeSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today), {
            records: all,
            todayRecord: nextTodayRecord,
          });
          hasLoadedOnce.current = true;
          lastAttendanceFetchRef.current = { key: fetchKey, time: Date.now() };
        } finally {
          setLoading(false);
          inFlightAttendancePromise.current = null;
        }
      })();

      await inFlightAttendancePromise.current;
    },
    [employeeId, today]
  );

  useEffect(() => {
    if (!employeeId) return;
    const cached = readSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today));
    if (cached && !hasLoadedOnce.current) {
      setRecords(cached.records);
      setTodayRecord(cached.todayRecord);
      setLoading(false);
      hasLoadedOnce.current = true;
    }
    loadRecords(true);

    // Polling replaces the realtime channel (punches from a terminal show up within 30s while the tab is open).
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadRecords(false);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [employeeId, today, loadRecords]);

  // The server now stores the corrected status and late minutes at check-in, so the old browser-side
  // "auto-correct" write is gone; screens still display records through enrichAttendanceRecordWithDynamicSchedule.

  return { records, todayRecord, setTodayRecord, loading, loadRecords };
}
