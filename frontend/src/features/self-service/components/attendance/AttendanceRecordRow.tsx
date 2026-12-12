import { OutsideCheckoutChip } from "@/features/attendance-scheduling/attendance-logs/components/OutsideCheckoutChip";
import { outsideCheckoutDetails } from "@/features/attendance-scheduling/attendance-logs/outsideCheckoutDetails";
import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useNavigate } from "react-router-dom";
import { calcNetHours } from "@/features/attendance-scheduling";
import { parseAttendanceNote } from "./attendanceNote";

interface RecordItem {
  id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes: number;
  /** Written by the reason rule at check-in; authoritative when present. */
  late_reason?: string | null;
  /** Written by the reason rule at check-out; authoritative when present. */
  early_checkout_reason?: string | null;
  is_late?: boolean;
  is_early_checkout?: boolean;
  early_leave_minutes?: number;
  hours_worked?: number | string | null;
  break_out?: string | null;
  break_in?: string | null;
  notes: string | null;
}

interface Props {
  record: RecordItem;
  isLast?: boolean;
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; border: string; icon: string }> = {
  ontime: { label: "On Time", bg: "bg-emerald-50 dark:bg-emerald-950/40", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800/60", icon: "ri-checkbox-circle-line" },
  present: { label: "On Time", bg: "bg-emerald-50 dark:bg-emerald-950/40", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-800/60", icon: "ri-checkbox-circle-line" },
  late: { label: "Late", bg: "bg-amber-50 dark:bg-amber-950/40", text: "text-amber-700 dark:text-amber-300", border: "border-amber-200 dark:border-amber-800/60", icon: "ri-time-line" },
  absent: { label: "Absent", bg: "bg-rose-50 dark:bg-rose-950/40", text: "text-rose-700 dark:text-rose-300", border: "border-rose-200 dark:border-rose-800/60", icon: "ri-close-circle-line" },
  half_day: { label: "Half Day", bg: "bg-sky-50 dark:bg-sky-950/40", text: "text-sky-700 dark:text-sky-300", border: "border-sky-200 dark:border-sky-800/60", icon: "ri-sun-line" },
  wfh: { label: "WFH", bg: "bg-purple-50 dark:bg-purple-950/40", text: "text-purple-700 dark:text-purple-300", border: "border-purple-200 dark:border-purple-800/60", icon: "ri-home-office-line" },
  remote: { label: "Remote", bg: "bg-sky-50 dark:bg-sky-950/40", text: "text-sky-700 dark:text-sky-300", border: "border-sky-200 dark:border-sky-800/60", icon: "ri-home-office-line" },
};

function formatTime(t: string | null) {
  if (!t) return "—";
  const [h, m] = t.split(":");
  const hour = parseInt(h);
  const ampm = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${m} ${ampm}`;
}

/** 134 -> "2h 14m", 14 -> "14m". */
function formatMinutes(mins: number) {
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

export const AttendanceRecordRow = memo(function AttendanceRecordRow({ record: r, isLast = false }: Props) {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const openDetail = () => {
    if (r.date) navigate(`/self-service/attendance/${r.date}`);
  };
  // Checked out away from the office without a check-in: the checkout is the day's record.
  const outsideCheckout = outsideCheckoutDetails(r);
  const isOutside = r.notes?.toLowerCase().includes("outside work");
  const meta = isOutside
    ? { label: "Outside Work", bg: "bg-teal-50 dark:bg-teal-950/40", text: "text-teal-700 dark:text-teal-300", border: "border-teal-200 dark:border-teal-800/60", icon: "ri-map-pin-user-line" }
    : STATUS_CONFIG[r.status] || { label: r.status, bg: "bg-muted", text: "text-foreground", border: "border-border", icon: "ri-circle-line" };

  const d = new Date(r.date + "T00:00:00");
  const monthDay = d.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
  const weekday = d.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" });

  const today = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(today) - startOfDay(d)) / 86400000);
  const isTodayRecord = dayDiff === 0;
  const dayTitle = isTodayRecord ? `${$ui("Today")} · ${weekday}, ${monthDay}` : `${weekday}, ${monthDay}`;

  const rawHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  // calcNetHours reports "0h" for an in/out pair in the same minute.
  const netHours = rawHours === "0h" ? "< 1m" : rawHours;
  const lateLabel = r.late_minutes > 0 ? formatMinutes(r.late_minutes) : "";

  const stillCheckedIn = isTodayRecord && !!r.clock_in && !r.clock_out;
  const missingCheckout = !isTodayRecord && !!r.clock_in && !r.clock_out;
  const hasEarlyLeave = !!r.clock_in && !!r.clock_out && (r.is_early_checkout || (r.early_leave_minutes || 0) > 0);

  const note = parseAttendanceNote(r.notes, r.late_minutes > 0, {
    lateReason: r.late_reason ?? null,
    earlyReason: r.early_checkout_reason ?? null,
  });
  const reasonLines = [
    note?.late && { label: "Late reason:", text: note.late },
    note?.early && { label: "Early checkout reason:", text: note.early },
    note?.note && { label: "Note:", text: note.note },
  ].filter(Boolean) as Array<{ label: string; text: string }>;

  return (
    <div>
      {/* Desktop / Tablet: Professional Table Row */}
      <div
        onClick={openDetail}
        className={`hidden min-h-[58px] cursor-pointer grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] items-center gap-3 px-4 py-2.5 text-xs transition-colors hover:bg-accent sm:grid ${
          isLast ? "" : "border-b border-border"
        }`}
      >
        {/* Date */}
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-foreground">{monthDay}</span>
          <span className="font-normal text-muted-foreground">{weekday}</span>
        </div>

        {/* Check In */}
        <div>
          <span className="font-semibold text-foreground tabular-nums">{$ui(formatTime(r.clock_in))}</span>
          {r.late_minutes > 0 ? (
            <span className="mt-0.5 block text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
              {$ui("Late")} {lateLabel}
            </span>
          ) : r.clock_in ? (
            <span className="mt-0.5 block text-[10.5px] text-muted-foreground">{$ui("On time")}</span>
          ) : null}
        </div>

        {/* Check Out */}
        <div>
          <span className="font-semibold text-foreground tabular-nums">{$ui(formatTime(r.clock_out))}</span>
          <OutsideCheckoutChip record={r} />
          {hasEarlyLeave && !note?.early && (
            <span className="mt-0.5 block text-[10.5px] text-muted-foreground">{$ui("Early check out")}</span>
          )}
        </div>

        {/* Hours Logged */}
        <div>
          <span className="font-bold text-foreground tabular-nums">{$ui(netHours)}</span>
          <span className="mt-0.5 block text-[10.5px] text-muted-foreground">{$ui("logged")}</span>
        </div>

        {/* Status & Reason */}
        <div className="min-w-0">
          <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-bold ${meta.bg} ${meta.text} ${meta.border}`}>
            <i className={`${meta.icon} text-[11px]`} />
            <span className="capitalize">{$ui(meta.label)}</span>
          </span>
          {reasonLines.map((line) => (
            <p key={line.label} className="mt-1 truncate text-[11px] text-foreground" title={line.text}>
              <span className="font-normal text-muted-foreground">{$ui(line.label)} </span>
              <span className="font-medium text-foreground">{line.text}</span>
            </p>
          ))}
        </div>
      </div>

      {/* Mobile: records list row */}
      <div
        onClick={openDetail}
        className={`cursor-pointer px-4 py-3 transition-colors active:bg-accent/60 sm:hidden ${
          isLast ? "" : "border-b border-slate-100 dark:border-border"
        }`}
      >
        <div className="flex items-baseline gap-2">
          <h3 className="min-w-0 truncate text-[13px] font-bold leading-tight text-foreground">{dayTitle}</h3>
          <span className="ml-auto shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
            {!r.clock_in ? "—" : r.clock_out ? $ui(netHours) : $ui("In progress")}
          </span>
        </div>

        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] leading-snug tabular-nums">
          {r.clock_in ? (
            <>
              <span className="shrink-0 text-muted-foreground">
                {$ui("In")} <span className="font-semibold text-foreground">{formatTime(r.clock_in)}</span>
              </span>

              {r.late_minutes > 0 && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  <i className="ri-time-line text-[10px]" aria-hidden="true" />
                  {$ui("Late")} {lateLabel}
                </span>
              )}

              <i className="ri-arrow-right-line shrink-0 text-[11px] text-slate-300 dark:text-slate-600" aria-hidden="true" />

              {r.clock_out ? (
                <span className="min-w-0 text-muted-foreground">
                  {$ui("Out")} <span className="font-semibold text-foreground">{formatTime(r.clock_out)}</span>
                </span>
              ) : missingCheckout ? (
                <span className="inline-flex min-w-0 items-center gap-1 truncate font-semibold text-rose-600 dark:text-rose-400">
                  <i className="ri-error-warning-line text-[11px]" aria-hidden="true" />
                  {$ui("Missing check-out")}
                </span>
              ) : (
                <span className="min-w-0 truncate text-muted-foreground">{$ui("Not checked out")}</span>
              )}

              <OutsideCheckoutChip record={r} />
            </>
          ) : (
            <>
              <span className="min-w-0 truncate text-muted-foreground">
                {$ui(outsideCheckout ? "Outside Checkout" : "No check-in recorded")}
              </span>
              <OutsideCheckoutChip record={r} />
            </>
          )}
        </div>

        {(stillCheckedIn || hasEarlyLeave || !r.clock_in) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {stillCheckedIn && (
              <span className="inline-flex items-center rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                {$ui("Checked in")}
              </span>
            )}
            {hasEarlyLeave && (
              <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {$ui("Early leave")}
              </span>
            )}
            {!r.clock_in && (
              <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${meta.bg} ${meta.text}`}>
                <span className="capitalize">{$ui(meta.label)}</span>
              </span>
            )}
          </div>
        )}

        {reasonLines.map((line) => (
          <p key={line.label} className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">
            <span>{$ui(line.label)} </span>
            <span className="font-medium text-foreground">{line.text}</span>
          </p>
        ))}
      </div>
    </div>
  );
});
