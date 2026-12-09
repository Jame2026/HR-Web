import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { WorkScheduleSettings } from "@/lib/workSchedule";

interface AttendanceRecord {
  id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes: number;
  early_leave_minutes: number;
  hours_worked: number | null;
}

interface Last7DaysCardProps {
  last7Days: string[];
  records: AttendanceRecord[];
  today: string;
  scheduleSettings: WorkScheduleSettings;
  fmtHM: (hours: number | null | undefined) => string;
}

export function Last7DaysCard({
  last7Days,
  records,
  today,
}: Last7DaysCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-xl shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-border bg-muted">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Last 7 Days")}</p>
        <div className="flex items-center gap-2 text-[9.5px] font-semibold text-muted-foreground">
          <span>{$ui("7-Day Log")}</span>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.5rem),1fr))] gap-2 p-2 sm:p-2.5">
        {last7Days.filter((d) => {
          // Weekends are not working days, so they get no column.
          const day = new Date(`${d}T12:00:00Z`).getUTCDay();
          return day !== 0 && day !== 6;
        }).map((d) => {
          const rec = records.find((r) => r.date === d);
          const dt = new Date(d);
          const dayName = dt.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" }).slice(0, 3);
          const dayNum = dt.getDate();
          const isT = d === today;
          const isLate = rec?.status === "late" || (rec?.late_minutes || 0) > 0;

          return (
            <div
              key={d}
              className={`rounded-lg border p-1.5 flex flex-col items-center justify-between text-center transition-all ${
                isT
                  ? "border-primary dark:border-primary bg-primary/5 dark:bg-primary/10 ring-1 ring-primary/25 dark:ring-primary/25"
                  : "border-border bg-muted hover:bg-accent"
              }`}
            >
              <span className={`text-[9px] font-bold uppercase tracking-tight ${isT ? "text-primary dark:text-primary" : "text-muted-foreground"}`}>
                {dayName}
              </span>

              <span className={`text-xs sm:text-sm font-bold tabular-nums my-0.5 ${isT ? "text-primary dark:text-primary" : "text-foreground"}`}>
                {dayNum}
              </span>

              <div className="w-full text-[9px] font-medium truncate">
                {rec?.clock_in ? (
                  <span className={`tabular-nums font-semibold ${isLate ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>
                    {rec.clock_in.slice(0, 5)}
                  </span>
                ) : (
                  <span className="text-slate-300 dark:text-foreground">—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
