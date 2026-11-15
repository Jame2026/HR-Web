import { getUiLocale } from "@/i18n/locale";
import { useUiText } from "@/hooks/useUiText";
import { addDaysYMD, todayYMD, DEFAULT_TIMEZONE } from "@/lib/date";
import { Button } from "@/shared/components/ui/button";
import type { AttendanceRecord } from "../types";

interface MobileWeeklyStatusCardProps {
  records: AttendanceRecord[];
  isCheckedIn: boolean;
  onViewCalendar: () => void;
  timeZone?: string;
}

export function MobileWeeklyStatusCard({ records, isCheckedIn, onViewCalendar, timeZone = DEFAULT_TIMEZONE }: MobileWeeklyStatusCardProps) {
  const tx = useUiText();
  const today = todayYMD(timeZone);
  const date = new Date(`${today}T12:00:00Z`);
  const monday = addDaysYMD(today, -((date.getUTCDay() + 6) % 7));
  const locale = getUiLocale("en-US");
  const days = Array.from({ length: 7 }, (_, index) => {
    const ymd = addDaysYMD(monday, index);
    const record = records.find((item) => item.date === ymd);
    const status = record?.status === "absent" ? "Absent"
      : record?.status === "late" ? "Late"
      : record?.clock_in || (ymd === today && isCheckedIn) ? "Present"
      : ymd > today ? "Upcoming" : "No record on this date";
    const appearance = status === "Present" ? "bg-primary text-primary-foreground"
      : status === "Late" ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
      : status === "Absent" ? "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
      : "bg-muted text-muted-foreground";
    const icon = status === "Present" ? "ri-check-line" : status === "Late" ? "ri-time-line" : status === "Absent" ? "ri-close-line" : "ri-subtract-line";
    return { ymd, status, appearance, icon, label: new Date(`${ymd}T12:00:00Z`).toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }) };
  });

  return (
    <section aria-label={tx("This week status")} className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{tx("This week status")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{date.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={onViewCalendar} aria-label={tx("View full calendar")}>
          <i aria-hidden="true" className="ri-arrow-right-line text-lg" />
        </Button>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days.map((day) => (
          <li key={day.ymd} aria-label={`${day.ymd}: ${tx(day.status)}`} aria-current={day.ymd === today ? "date" : undefined} className="flex min-w-0 flex-col items-center gap-2">
            <span className={`max-w-full text-xs font-medium ${day.ymd === today ? "text-primary" : "text-muted-foreground"}`}>{day.label}</span>
            <span className={`flex h-8 w-8 items-center justify-center rounded-full ${day.appearance} ${day.ymd === today ? "ring-2 ring-ring ring-offset-2 ring-offset-card" : ""}`}>
              <i aria-hidden="true" className={`${day.icon} text-base`} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
