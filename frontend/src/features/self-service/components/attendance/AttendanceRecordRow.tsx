import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { calcNetHours } from "@/features/attendance-scheduling";

interface RecordItem {
  id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes: number;
  early_leave_minutes?: number;
  hours_worked?: number | string | null;
  break_out?: string | null;
  break_in?: string | null;
  notes: string | null;
}

interface Props {
  record: RecordItem;
  isToday?: boolean;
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

export const AttendanceRecordRow = memo(function AttendanceRecordRow({ record: r, isToday }: Props) {
  const $ui = useAppUiText();
  const isOutside = r.notes?.toLowerCase().includes("outside work");
  const meta = isOutside
    ? { label: "Outside Work", bg: "bg-teal-50 dark:bg-teal-950/40", text: "text-teal-700 dark:text-teal-300", border: "border-teal-200 dark:border-teal-800/60", icon: "ri-map-pin-user-line" }
    : STATUS_CONFIG[r.status] || { label: r.status, bg: "bg-muted", text: "text-foreground", border: "border-border", icon: "ri-circle-line" };

  const d = new Date(r.date + "T00:00:00");
  const monthDay = d.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
  const weekday = d.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" });
  const isActive = !r.clock_out && Boolean(r.clock_in) && Boolean(isToday);

  const cleanNote = r.notes ? r.notes.replace(/^Early checkout reason:\s*/i, "").trim() : null;
  const isEarlyCheckoutNote = r.notes?.toLowerCase().includes("early checkout");

  return (
    <div>
      {/* Desktop / Tablet: Professional Table Row */}
      <div className={`hidden sm:grid grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] gap-3 px-4 py-3 items-center border-b border-border hover:bg-accent transition-colors text-xs ${
        isToday ? "bg-blue-50/20 dark:bg-blue-950/10" : ""
      }`}>
        {/* Date */}
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-foreground">{monthDay}</span>
            <span className="text-muted-foreground font-medium">{weekday}</span>
            {isToday && (
              <span className="text-[9.5px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded border border-blue-200/60 dark:border-blue-800/60">{$ui("Today")}</span>
            )}
          </div>
        </div>

        {/* Check In */}
        <div>
          <span className="font-semibold text-foreground tabular-nums">
            {$ui(formatTime(r.clock_in))}
          </span>
          {r.late_minutes > 0 ? (
            <span className="block text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
              +{r.late_minutes}{$ui("m late")}</span>
          ) : r.clock_in ? (
            <span className="block text-[11px] text-muted-foreground mt-0.5">{$ui("On time")}</span>
          ) : null}
        </div>

        {/* Check Out */}
        <div>
          {isActive ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />{$ui("Working")}</span>
          ) : (
            <>
              <span className="font-semibold text-foreground tabular-nums">
                {$ui(formatTime(r.clock_out))}
              </span>
              {r.clock_out && (r.early_leave_minutes || 0) > 0 && !cleanNote && (
                <span className="block text-[11px] text-muted-foreground mt-0.5">{$ui("Early check out")}</span>
              )}
            </>
          )}
        </div>

        {/* Hours Logged */}
        <div>
          <span className="font-bold text-foreground tabular-nums">
            {$ui(calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked))}
          </span>
          <span className="block text-[10.5px] text-muted-foreground">{$ui("logged")}</span>
        </div>

        {/* Status & Reason */}
        <div className="min-w-0">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold border ${meta.bg} ${meta.text} ${meta.border}`}>
            <i className={`${meta.icon} text-[11px]`} />
            <span className="capitalize">{$ui(meta.label)}</span>
          </span>
          {cleanNote && (
            <p className="text-[11px] text-foreground truncate mt-1" title={cleanNote}>
              <span className="text-muted-foreground font-normal">{isEarlyCheckoutNote ? $ui("Early leave:") : $ui("Note:")}</span>
              <span className="font-medium text-foreground">{cleanNote}</span>
            </p>
          )}
        </div>
      </div>

      {/* Mobile Card Layout */}
      <div className={`sm:hidden p-3.5 border-b border-border ${
        isToday ? "bg-blue-50/20 dark:bg-blue-950/10" : ""
      }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-foreground">{monthDay}</span>
            <span className="text-xs text-muted-foreground font-medium">({weekday})</span>
            {isToday && (
              <span className="text-[9.5px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded border border-blue-200/60">{$ui("Today")}</span>
            )}
          </div>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold border ${meta.bg} ${meta.text} ${meta.border}`}>
            <i className={`${meta.icon} text-[11px]`} />
            <span className="capitalize">{$ui(meta.label)}</span>
          </span>
        </div>

        <div className="flex items-center justify-between text-xs py-2 px-3 rounded-lg bg-muted border border-border">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">{$ui("In")}</span>
            <span className="font-semibold text-foreground tabular-nums">{$ui(formatTime(r.clock_in))}</span>
            {r.late_minutes > 0 && (
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block">+{r.late_minutes}m</span>
            )}
          </div>
          <div className="text-slate-300 dark:text-foreground text-sm">→</div>
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">{$ui("Out")}</span>
            {isActive ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-xs">{$ui("Active")}</span>
            ) : (
              <span className="font-semibold text-foreground tabular-nums">{$ui(formatTime(r.clock_out))}</span>
            )}
          </div>
          <div className="text-slate-300 dark:text-foreground text-sm">|</div>
          <div className="text-right">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">{$ui("Hours")}</span>
            <span className="font-bold text-foreground tabular-nums">
              {$ui(calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked))}
            </span>
          </div>
        </div>

        {cleanNote && (
          <p className="text-[11px] text-foreground mt-2 truncate">
            <span className="text-muted-foreground">{isEarlyCheckoutNote ? $ui("Early leave:") : $ui("Note:")}</span>
            <span className="font-medium text-foreground">{cleanNote}</span>
          </p>
        )}
      </div>
    </div>
  );
});
