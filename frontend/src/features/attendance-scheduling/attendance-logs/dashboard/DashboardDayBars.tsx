import { useUiText } from "@/hooks/useUiText";
import type { DayCount } from "./dashboardMetrics";
import { LATE_COLOR, ON_TIME_COLOR } from "./dashboardStyles";

interface Props {
  daily: DayCount[];
  selectedDate?: string;
  label: (date: string) => string;
  onSelect: (date: string) => void;
}

function Segment({ value, max, color }: Readonly<{ value: number; max: number; color: string }>) {
  if (value <= 0) return null;
  return <span className="w-full rounded-t-sm" style={{ height: `${(value / max) * 100}%`, background: color }} />;
}

export function DashboardDayBars({ daily, selectedDate, label, onSelect }: Readonly<Props>) {
  const ui = useUiText();
  const max = Math.max(1, ...daily.map((day) => day.onTime + day.late));
  const bars = daily.map((day) => (
    <button
      key={day.date}
      type="button"
      aria-pressed={selectedDate === day.date}
      aria-label={`${label(day.date)}: ${ui("On time")} ${day.onTime}, ${ui("Late")} ${day.late}`}
      onClick={() => onSelect(day.date)}
      className={`flex min-w-7 flex-1 cursor-pointer flex-col items-center gap-1 rounded-md px-1 ${selectedDate === day.date ? "bg-primary/10" : "hover:bg-muted"}`}
    >
      <span className="flex h-56 w-full max-w-6 flex-col justify-end gap-0.5">
        <Segment value={day.late} max={max} color={LATE_COLOR} />
        <Segment value={day.onTime} max={max} color={ON_TIME_COLOR} />
      </span>
      <span className="text-xs text-muted-foreground">{Number(day.date.slice(8, 10))}</span>
    </button>
  ));

  return (
    <div className="flex gap-3">
      <div className="flex h-56 flex-col justify-between text-right text-xs text-muted-foreground" aria-hidden="true">
        <span>{max}</span><span>{Math.round(max / 2)}</span><span>0</span>
      </div>
      <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">{bars}</div>
    </div>
  );
}
