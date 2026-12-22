import { useState, useEffect, useCallback, useRef } from "react";
import { addDaysYMD } from "@/lib/date";
import type { AttendanceRecord } from "../../types";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";
import type { ResolvedDailySchedule } from "@/features/attendance-scheduling";
import { readSessionSnapshot, writeSessionSnapshot } from "@/shared/lib/sessionSnapshot";

const POLL_MS = 30_000;

type DailyOverride = ResolvedDailySchedule & { date: string; breakStart?: string; breakEnd?: string };
type AttendanceResponse = { records: AttendanceRecord[]; overrides: DailyOverride[] };
type AttendanceSnapshot = AttendanceResponse & { todayRecord: AttendanceRecord | null };

const attendanceSnapshotKey = (employeeId: string, today: string) => `attendance:${employeeId}:${today}`;

export function useEmployeeAttendanceRecords(employeeId: string, today: string) {
  const [initialSnapshot] = useState(() =>
    employeeId ? readSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today)) : undefined
  );
  const [overrides, setOverrides] = useState<DailyOverride[]>(() => initialSnapshot?.overrides ?? []);
  const [records, setRecords] = useState<AttendanceRecord[]>(() => initialSnapshot?.records ?? []);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(() => initialSnapshot?.todayRecord ?? null);
  const [loading, setLoading] = useState(() => !initialSnapshot);
  const hasLoadedOnce = useRef(Boolean(initialSnapshot));

  const inFlightAttendancePromise = useRef<Promise<void> | null>(null);
  const generation = useRef(0);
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

      const requestGeneration = generation.current;
      inFlightAttendancePromise.current = (async () => {
        try {
          const fromDate = addDaysYMD(today, -30);
          const { data } = await asResult(api.get<AttendanceResponse>(
            `/attendance/my-records?from=${fromDate}&to=${today}&schedules=1`,
            { signal: AbortSignal.timeout(15000) }
          ));
          if (!data || requestGeneration !== generation.current) return;
          const { records: all, overrides: schedules } = data;
          setOverrides(schedules);
          const nextTodayRecord = all.find((r) => r.date === today) || null;
          setRecords(all);
          setTodayRecord(nextTodayRecord);
          writeSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today), {
            records: all, overrides: schedules,
            todayRecord: nextTodayRecord,
          });
          hasLoadedOnce.current = true;
          lastAttendanceFetchRef.current = { key: fetchKey, time: Date.now() };
        } finally {
          if (requestGeneration === generation.current) {
            setLoading(false);
            inFlightAttendancePromise.current = null;
          }
        }
      })();

      await inFlightAttendancePromise.current;
    },
    [employeeId, today]
  );

  useEffect(() => {
    if (!employeeId) return;
    const cached = readSessionSnapshot<AttendanceSnapshot>(attendanceSnapshotKey(employeeId, today));
    setOverrides(cached?.overrides ?? []);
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
    return () => {
      clearInterval(timer);
      generation.current++;
      inFlightAttendancePromise.current = null;
    };
  }, [employeeId, today, loadRecords]);

  // The server now stores the corrected status and late minutes at check-in, so the old browser-side
  // "auto-correct" write is gone; screens still display records through enrichAttendanceRecordWithDynamicSchedule.

  return { records, overrides, todayRecord, setTodayRecord, loading, loadRecords };
}
