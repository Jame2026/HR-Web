import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface DailyReportSummaryCardsProps {
  todayCount: number;
  todayHours: number;
  weekCount: number;
  weekHours: number;
}

export function DailyReportSummaryCards({
  todayCount,
  todayHours,
  weekCount,
  weekHours,
}: DailyReportSummaryCardsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div className="bg-white border border-border rounded-xl p-4 shadow-2xs">
        <p className="text-xl font-bold text-foreground">{todayCount}</p>
        <p className="text-[11px] text-muted-foreground">{$ui("Entries today")}</p>
      </div>
      <div className="bg-white border border-border rounded-xl p-4 shadow-2xs">
        <p className="text-xl font-bold text-foreground">{Math.round(todayHours * 10) / 10}h</p>
        <p className="text-[11px] text-muted-foreground">{$ui("Hours today")}</p>
      </div>
      <div className="bg-white border border-border rounded-xl p-4 shadow-2xs">
        <p className="text-xl font-bold text-foreground">{weekCount}</p>
        <p className="text-[11px] text-muted-foreground">{$ui("Entries this week")}</p>
      </div>
      <div className="bg-white border border-border rounded-xl p-4 shadow-2xs">
        <p className="text-xl font-bold text-foreground">{Math.round(weekHours * 10) / 10}h</p>
        <p className="text-[11px] text-muted-foreground">{$ui("Hours this week")}</p>
      </div>
    </div>
  );
}
