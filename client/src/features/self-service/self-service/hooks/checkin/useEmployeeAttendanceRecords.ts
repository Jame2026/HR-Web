import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { addDaysYMD } from "@/lib/date";
import type { AttendanceRecord, BranchGeofence } from "../../types";
import { enrichAttendanceRecordWithDynamicSchedule } from "@/features/time-attendance/attendance/utils/scheduleDisplayUtils";
import type { ScheduleTemplate } from "@/features/time-attendance/attendance/components/schedule-templates/types";
import type { ManagedShift } from "@/features/time-attendance/attendance/components/shifts-manager/types";

export function useEmployeeAttendanceRecords(
  employeeId: string,
  today: string,
  scheduleTemplates: ScheduleTemplate[],
  shifts: ManagedShift[],
  branch: BranchGeofence | null
) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const hasLoadedOnce = useRef(false);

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
          const { data } = await supabase
            .from("attendance_records")
            .select("*")
            .is("deleted_at", null)
            .eq("employee_id", employeeId)
            .gte("date", fromDate)
            .order("date", { ascending: false });

          const all = data || [];
          setRecords(all);
          setTodayRecord(all.find((r) => r.date === today) || null);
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
    loadRecords(true);

    const channel = supabase
      .channel(`attendance_emp_${employeeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "attendance_records",
          filter: `employee_id=eq.${employeeId}`,
        },
        () => {
          loadRecords(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [employeeId, loadRecords]);

  // Auto-correct today's attendance record in the database if it was erroneously marked as late
  useEffect(() => {
    if (!todayRecord || !todayRecord.clock_in || todayRecord.date !== today) return;
    const enriched = enrichAttendanceRecordWithDynamicSchedule(
      todayRecord,
      employeeId,
      scheduleTemplates,
      shifts,
      branch
    );
    if (enriched.status !== todayRecord.status || enriched.late_minutes !== todayRecord.late_minutes) {
      supabase
        .from("attendance_records")
        .update({
          status: enriched.status,
          late_minutes: enriched.late_minutes,
        })
        .eq("id", todayRecord.id)
        .then(({ error }) => {
          if (!error) {
            setTodayRecord((prev) =>
              prev ? { ...prev, status: enriched.status, late_minutes: enriched.late_minutes } : null
            );
          }
        });
    }
  }, [todayRecord, today, employeeId, scheduleTemplates, shifts, branch]);

  return { records, todayRecord, setTodayRecord, loading, loadRecords };
}
