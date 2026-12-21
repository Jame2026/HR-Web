import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { calcNetHours } from "@/features/attendance-scheduling";
import type { BranchGeofence } from "../../../types";
import { parseAttendanceNote } from "../attendanceNote";
import { AttendanceDetailTimeline } from "./AttendanceDetailTimeline";
import { AttendanceLocationMap } from "./AttendanceLocationMap";

export interface AttendanceReviewRecord {
  clock_in: string | null;
  clock_out: string | null;
  clock_in_latitude?: number | null;
  clock_in_longitude?: number | null;
  clock_out_latitude?: number | null;
  clock_out_longitude?: number | null;
  hours_worked?: number | null;
  break_out?: string | null;
  break_in?: string | null;
  status: string;
  late_minutes?: number | null;
  early_leave_minutes?: number | null;
  is_early_checkout?: boolean;
  late_reason?: string | null;
  early_checkout_reason?: string | null;
  notes?: string | null;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  ontime: { label: "On Time", className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60" },
  present: { label: "On Time", className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60" },
  late: { label: "Late", className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60" },
  absent: { label: "Absent", className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60" },
  half_day: { label: "Half Day", className: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60" },
  wfh: { label: "WFH", className: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60" },
  remote: { label: "Remote", className: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60" },
};

function formatMinutes(mins: number) {
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

interface AttendanceDayReviewProps {
  date: string;
  record: AttendanceReviewRecord;
  office: BranchGeofence | null;
  mapLoading?: boolean;
  onBack?: () => void;
  /**
   * Hide the Check In / Check Out timeline. Used where the host screen already
   * lists the punch times (e.g. the admin Time Log table), so they are not
   * shown twice.
   */
  hideTimeline?: boolean;
}

function formatDisplayDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(getUiLocale("en-US"), { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function AttendanceDayReview({
  date,
  record,
  office,
  mapLoading = false,
  onBack,
  hideTimeline = false,
}: Readonly<AttendanceDayReviewProps>) {
  const $ui = useUiText();
  const lateMinutes = record.late_minutes ?? 0;
  const earlyMinutes = record.early_leave_minutes ?? 0;
  const isOutside = Boolean(record.notes?.toLowerCase().includes("outside work"));
  const badge = isOutside
    ? { label: "Outside Work", className: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60" }
    : STATUS_BADGE[record.status] ?? { label: record.status || "—", className: "bg-muted text-foreground border-border" };
  const rawHours = calcNetHours(record.clock_in, record.clock_out, record.break_out, record.break_in, record.hours_worked);
  const netHours = rawHours === "0h" ? "< 1m" : rawHours;

  const parsedNote = parseAttendanceNote(record.notes ?? null, lateMinutes > 0, {
    lateReason: record.late_reason ?? null,
    earlyReason: record.early_checkout_reason ?? null,
  });
  const reasonItems = [
    parsedNote?.late && { label: "Late reason", text: parsedNote.late },
    parsedNote?.early && { label: "Early checkout reason", text: parsedNote.early },
    parsedNote?.outside && { label: "Outside reason", text: parsedNote.outside },
    parsedNote?.note && { label: "Note", text: parsedNote.note },
  ].filter(Boolean) as Array<{ label: string; text: string }>;

  return (
    <div className="w-full space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-primary">{$ui("Review your day")}</p>
          <h2 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-2xl">{formatDisplayDate(date)}</h2>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-colors hover:bg-accent dark:bg-card"
          >
            <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        )}
      </header>

      <section
        aria-label={$ui("Status & Reason")}
        className="rounded-2xl border border-slate-100 bg-card p-4 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badge.className}`}>
              {$ui(badge.label)}
            </span>
            {lateMinutes > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                <i className="ri-time-line text-[11px]" aria-hidden="true" />
                {$ui("Late")} {formatMinutes(lateMinutes)}
              </span>
            )}
            {(record.is_early_checkout || earlyMinutes > 0) && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {$ui("Early check out")}
                {earlyMinutes > 0 ? ` · ${formatMinutes(earlyMinutes)}` : ""}
              </span>
            )}
          </div>
          {record.clock_in && (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {record.clock_out ? $ui(netHours) : $ui("In progress")}
            </span>
          )}
        </div>

        {reasonItems.length > 0 && (
          <dl className="mt-3 space-y-2.5 border-t border-border pt-3">
            {reasonItems.map((item) => (
              <div key={item.label}>
                <dt className="text-[11px] font-medium text-muted-foreground">{$ui(item.label)}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-[13px] font-medium leading-snug text-foreground">
                  {item.text}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {!hideTimeline && (
        <AttendanceDetailTimeline
          checkIn={record.clock_in}
          checkOut={record.clock_out}
          checkInGps={record.clock_in_latitude != null && record.clock_in_longitude != null}
          checkOutGps={record.clock_out_latitude != null && record.clock_out_longitude != null}
        />
      )}
      <AttendanceLocationMap
        office={{
          lat: office?.latitude ?? null,
          lng: office?.longitude ?? null,
          radius: office?.geofence_radius_m ?? 100,
          name: office?.name,
        }}
        loading={mapLoading}
        checkIn={{ lat: record.clock_in_latitude ?? null, lng: record.clock_in_longitude ?? null }}
        checkOut={{ lat: record.clock_out_latitude ?? null, lng: record.clock_out_longitude ?? null }}
      />
    </div>
  );
}
