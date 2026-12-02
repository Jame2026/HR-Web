import { getUiLocale } from "@/i18n/locale";
import { useUiText } from "@/hooks/useUiText";
import { addDaysYMD, todayYMD, DEFAULT_TIMEZONE } from "@/lib/date";
import type { AttendanceRecord } from "../types";

interface MobileWeeklyStatusCardProps {
  records: AttendanceRecord[];
  isCheckedIn: boolean;
  onViewCalendar: () => void;
  timeZone?: string;
}

const SHORT_DAY = ["M", "T", "W", "Th", "Fr", "Sa", "Su"];

function ordinalSuffix(day: number): string {
  if (day % 100 >= 11 && day % 100 <= 13) return "th";
  return ["th", "st", "nd", "rd"][day % 10] ?? "th";
}

export function MobileWeeklyStatusCard({ records, isCheckedIn, onViewCalendar, timeZone = DEFAULT_TIMEZONE }: MobileWeeklyStatusCardProps) {
  const tx = useUiText();
  const today = todayYMD(timeZone);
  const date = new Date(`${today}T12:00:00Z`);
  const monday = addDaysYMD(today, -((date.getUTCDay() + 6) % 7));
  const locale = getUiLocale("en-US");
  const isEnglish = locale.startsWith("en");

  const days = Array.from({ length: 7 }, (_, index) => {
    const ymd = addDaysYMD(monday, index);
    const record = records.find((item) => item.date === ymd);
    const status = record?.status === "absent" ? "Absent"
      : record?.status === "late" ? "Late"
      : record?.clock_in || (ymd === today && isCheckedIn) ? "Present"
      : ymd > today ? "Upcoming" : "No record on this date";
    const appearance = status === "Present" ? "bg-[#1e3a8a] text-white dark:bg-primary dark:text-primary-foreground"
      : status === "Late" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
      : status === "Absent" ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
      : status === "Upcoming" ? "border border-dashed border-slate-300 text-slate-300 dark:border-border dark:text-muted-foreground"
      : "bg-slate-100 text-slate-400 dark:bg-muted dark:text-muted-foreground";
    const icon = status === "Present" ? "ri-check-line" : status === "Late" ? "ri-time-line" : status === "Absent" ? "ri-close-line" : "ri-subtract-line";
    const label = isEnglish
      ? SHORT_DAY[index]
      : new Date(`${ymd}T12:00:00Z`).toLocaleDateString(locale, { weekday: "narrow", timeZone: "UTC" });
    return { ymd, status, appearance, icon, label };
  });

  // Working week only — Saturday and Sunday are not shown.
  const visibleDays = days.filter((day) => {
    const weekdayIndex = new Date(`${day.ymd}T12:00:00Z`).getUTCDay();
    return weekdayIndex !== 0 && weekdayIndex !== 6;
  });

  const dayNumber = date.getUTCDate();
  const weekday = date.toLocaleDateString(locale, { weekday: "long", timeZone: "UTC" });
  const monthYear = date.toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <section aria-label={tx("This week status")} className="rounded-2xl border border-slate-100 bg-card p-5 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="text-[32px] font-extrabold leading-none tracking-tight text-[#1e3a8a] dark:text-primary">
            {dayNumber}
            {isEnglish && <sup className="ml-0.5 align-super text-xs font-bold">{ordinalSuffix(dayNumber)}</sup>}
          </span>
          <div className="pt-0.5">
            <p className="text-sm font-bold leading-tight text-foreground">{weekday}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{monthYear}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onViewCalendar}
          aria-label={tx("View full calendar")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 active:scale-95 dark:bg-muted dark:text-muted-foreground"
        >
          <i aria-hidden="true" className="ri-arrow-right-s-line text-lg" />
        </button>
      </div>

      <h2 className="mt-5 text-xs font-medium text-muted-foreground">{tx("This week status")}</h2>
      <ol className="mt-3 flex items-start justify-between gap-1">
        {visibleDays.map((day) => (
          <li
            key={day.ymd}
            aria-label={`${day.ymd}: ${tx(day.status)}`}
            aria-current={day.ymd === today ? "date" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-2"
          >
            <span className={`text-[11px] font-semibold ${day.ymd === today ? "text-[#1e3a8a] dark:text-primary" : "text-muted-foreground"}`}>{day.label}</span>
            <span className={`flex h-7 w-7 items-center justify-center rounded-full ${day.appearance} ${day.ymd === today ? "ring-2 ring-[#1e3a8a]/30 ring-offset-2 ring-offset-card dark:ring-primary/40" : ""}`}>
              <i aria-hidden="true" className={`${day.icon} text-sm font-bold`} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
