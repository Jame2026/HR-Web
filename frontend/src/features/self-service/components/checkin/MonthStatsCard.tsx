import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { WorkScheduleSettings } from "@/lib/workSchedule";

interface MonthStatsCardProps {
  recordsCount: number;
  presentCount: number;
  daysWithHours: number;
  punctuality: number;
  onTimeCount: number;
  lateCount: number;
  earlyLeaveCount: number;
  absentCount: number;
  totalHours: number;
  totalHoursFormatted?: string;
  avgHours: number;
  scheduleSettings: WorkScheduleSettings;
}

export function MonthStatsCard({
  recordsCount,
  presentCount,
  daysWithHours,
  punctuality,
  onTimeCount,
  lateCount,
  earlyLeaveCount,
  absentCount,
  totalHours,
  totalHoursFormatted,
  avgHours,
}: MonthStatsCardProps) {
  const $ui = useAppUiText();
  const stats = [
    { label: "Days Logged", value: presentCount, sub: `${daysWithHours} with hours`, icon: "ri-calendar-check-line" },
    { label: "Punctuality", value: `${punctuality}%`, sub: `${onTimeCount} on time`, icon: "ri-shield-check-line" },
    { label: "Late Arrivals", value: lateCount, sub: "After shift start", icon: "ri-time-line" },
    { label: "Early Leaves", value: earlyLeaveCount, sub: "Before shift end", icon: "ri-logout-circle-r-line" },
    { label: "Absences", value: absentCount, sub: absentCount === 0 ? "Perfect record" : "Unexcused", icon: "ri-user-unfollow-line" },
    { label: "Total Hours", value: totalHoursFormatted || `${totalHours.toFixed(0)}h`, sub: `avg ${avgHours.toFixed(1)}h/day`, icon: "ri-timer-line" },
  ];

  return (
    <div className="bg-white border border-border rounded-xl shadow-2xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-border bg-muted">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Last 30 Days Summary")}</p>
        <p className="text-[10px] text-muted-foreground font-mono">{recordsCount}{" "}{$ui("records")}</p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-px bg-border text-center">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 bg-card p-2.5 sm:p-3 flex flex-col items-center justify-center">
            <div className="flex items-center justify-center gap-1 mb-1 text-muted-foreground">
              <i className={`${s.icon} text-xs text-muted-foreground`} />
              <p className="text-[9.5px] font-bold uppercase tracking-wider break-words text-muted-foreground">{$ui(s.label)}</p>
            </div>
            <p className="max-w-full break-words text-sm sm:text-base font-bold text-foreground leading-tight tabular-nums">{s.value}</p>
            <p className="text-[9.5px] text-muted-foreground mt-0.5 break-words">{s.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
