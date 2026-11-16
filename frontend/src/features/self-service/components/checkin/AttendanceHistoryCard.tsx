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
  totalHours: number;
  totalHoursFormatted?: string;
  scheduleSettings: WorkScheduleSettings;
  getStatusColor?: (status: string) => string;
}

export function AttendanceHistoryCard({
  records,
  totalHours,
  totalHoursFormatted,
}: AttendanceHistoryCardProps) {
  const $ui = useAppUiText();
  const displayTotal = totalHoursFormatted || `${totalHours.toFixed(1)}h`;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white shadow-2xs">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border bg-muted px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-foreground sm:text-sm">{$ui("Daily Attendance Records")}</span>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {displayTotal}{$ui("total")}</span>
          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-foreground dark:bg-slate-700">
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
          <div className="hidden min-h-9 grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] items-center gap-3 border-b border-border bg-muted px-4 py-2 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
            <span>{$ui("Date")}</span>
            <span>{$ui("Check In")}</span>
            <span>{$ui("Check Out")}</span>
            <span>{$ui("Hours")}</span>
            <span>{$ui("Status & Reason")}</span>
          </div>

          <div>
            {records.map((r, index) => (
              <AttendanceRecordRow key={r.id} record={r} isLast={index === records.length - 1} />
            ))}
          </div>
        </>
      )}

    </div>
  );
}
