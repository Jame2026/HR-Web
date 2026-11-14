import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { WorkScheduleSettings } from "@/lib/workSchedule";
import { AttendanceRecordRow } from "../attendance/AttendanceRecordRow";

interface AttendanceRecord {
  id: string;
  employee_id?: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes: number;
  early_leave_minutes?: number;
  hours_worked?: number | null;
  notes: string | null;
  created_at?: string;
}

interface AttendanceHistoryCardProps {
  records: AttendanceRecord[];
  today: string;
  totalHours: number;
  totalHoursFormatted?: string;
  scheduleSettings: WorkScheduleSettings;
  getStatusColor?: (status: string) => string;
}

export function AttendanceHistoryCard({
  records,
  today,
  totalHours,
  totalHoursFormatted,
}: AttendanceHistoryCardProps) {
  const $ui = useAppUiText();
  const displayTotal = totalHoursFormatted || `${totalHours.toFixed(1)}h`;

  return (
    <div className="bg-white border border-border rounded-xl shadow-2xs overflow-hidden">
      <div className="bg-muted px-4 py-2.5 border-b border-border flex items-center justify-between">
        <span className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Daily Attendance Records")}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {displayTotal}{$ui("total")}</span>
          <span className="text-xs font-bold text-foreground bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
            {records.length}
          </span>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground text-center p-6">
          <i className="ri-fingerprint-line text-2xl mb-1.5 text-slate-300 dark:text-foreground" />
          <p className="text-xs font-semibold text-foreground">{$ui("No attendance records found")}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("No clock-in/out records for this period.")}</p>
        </div>
      ) : (
        <>
          {/* Table Column Headers (Desktop/Tablet) */}
          <div className="hidden sm:grid grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] gap-3 px-4 py-2.5 bg-muted border-b border-border text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>{$ui("Date")}</span>
            <span>{$ui("Check In")}</span>
            <span>{$ui("Check Out")}</span>
            <span>{$ui("Hours")}</span>
            <span>{$ui("Status & Reason")}</span>
          </div>

          <div className="divide-y divide-border">
            {records.map((r) => (
              <AttendanceRecordRow key={r.id} record={r} isToday={r.date === today} />
            ))}
          </div>
        </>
      )}

    </div>
  );
}
