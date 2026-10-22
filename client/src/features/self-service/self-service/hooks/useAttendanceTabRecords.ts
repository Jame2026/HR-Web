import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { toYMD } from "@/lib/date";
import type { AttendanceRecord } from "../types";

interface UseAttendanceTabRecordsProps {
  employeeId: string;
  filterMonth: string;
}

export function useAttendanceTabRecords({ employeeId, filterMonth }: UseAttendanceTabRecordsProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecords = useCallback(() => {
    if (!employeeId) return;
    setLoading(true);
    const [year, month] = filterMonth.split("-");
    const startDate = `${year}-${month}-01`;
    const endDate = toYMD(new Date(parseInt(year), parseInt(month), 0));

    supabase
      .from("attendance_records")
      .select("id, employee_id, date, clock_in, clock_out, status, late_minutes, early_leave_minutes, hours_worked, notes, created_at")
      .eq("employee_id", employeeId)
      .gte("date", startDate)
      .lte("date", endDate)
      .order("date", { ascending: false })
      .then(({ data }) => {
        setRecords((data as AttendanceRecord[]) || []);
        setLoading(false);
      });
  }, [employeeId, filterMonth]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const stats = useMemo(() => {
    const ontime = records.filter((r) => r.status === "ontime" || r.status === "present").length;
    const late = records.filter((r) => r.status === "late").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const totalMinutes = records.reduce((sum, r) => {
      if (!r.clock_in || !r.clock_out) return sum;
      const [ih, im] = r.clock_in.split(":").map(Number);
      const [oh, om] = r.clock_out.split(":").map(Number);
      const diff = (oh * 60 + om) - (ih * 60 + im);
      return sum + (diff > 0 ? diff : 0);
    }, 0);

    return { ontime, late, absent, totalMinutes };
  }, [records]);

  const totalHoursFormatted = stats.totalMinutes > 0
    ? `${Math.floor(stats.totalMinutes / 60)}h ${stats.totalMinutes % 60}m`
    : "0h";

  return {
    records,
    loading,
    fetchRecords,
    stats,
    totalHoursFormatted,
  };
}
