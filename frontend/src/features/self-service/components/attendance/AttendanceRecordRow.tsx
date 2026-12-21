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

function formatTime24Compact(t: string | null) {
  if (!t) return "—";
  const [h, m] = t.split(":");
  const hour = Number.parseInt(h, 10);
  if (Number.isNaN(hour) || !m) return "—";
  return `${hour}:${m}`;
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

  const dayNumber = d.getDate();
  const mobileDayLabel = `${weekday} ${dayNumber}`;

  const rawHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);
  // calcNetHours reports "0h" for an in/out pair in the same minute.
  const netHours = rawHours === "0h" ? "< 1m" : rawHours;
  const lateLabel = r.late_minutes > 0 ? formatMinutes(r.late_minutes) : "";

  const today = new Date();
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const isTodayRecord = Math.round((startOfDay(today) - startOfDay(d)) / 86400000) === 0;
  const stillCheckedIn = isTodayRecord && !!r.clock_in && !r.clock_out;
  const missingCheckout = !isTodayRecord && !!r.clock_in && !r.clock_out;
  const hasEarlyLeave = !!r.clock_in && !!r.clock_out && (r.is_early_checkout || (r.early_leave_minutes || 0) > 0);
  const in24 = formatTime24Compact(r.clock_in);
  const out24 = formatTime24Compact(r.clock_out);
  const mobileSummary = r.clock_in
    ? r.clock_out
      ? `${in24} – ${out24} · ${$ui(netHours)}`
      : stillCheckedIn
        ? `${in24} – … · ${$ui("In progress")}`
        : `${in24} – — · ${$ui("Missing out")}`
    : outsideCheckout
      ? $ui("Outside Checkout")
      : $ui(meta.label);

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

      {/* Mobile: compact single-line records list row */}
      <button
        type="button"
        onClick={openDetail}
        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors active:bg-accent/60 sm:hidden ${
          isLast ? "" : "border-b border-slate-100 dark:border-border"
        }`}
      >
        <span className="min-w-0 truncate text-[14.5px] font-semibold leading-tight text-foreground">
          {mobileDayLabel}
        </span>
        <span className={`shrink-0 whitespace-nowrap text-[14px] leading-tight tabular-nums ${
          missingCheckout ? "font-medium text-rose-600 dark:text-rose-400" : "text-muted-foreground"
        }`}>
          {mobileSummary}
        </span>
      </button>
    </div>
  );
});
