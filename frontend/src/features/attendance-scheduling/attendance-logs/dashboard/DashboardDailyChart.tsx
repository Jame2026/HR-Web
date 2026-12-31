import { useUiText } from "@/hooks/useUiText";
import type { DayCount } from "./dashboardMetrics";
import { DashboardDayBars } from "./DashboardDayBars";
import { LATE_COLOR, NO_RECORD_COLOR, ON_TIME_COLOR, panelClass, panelHeaderClass, panelTitleClass } from "./dashboardStyles";

interface Props {
  daily: DayCount[];
  selected: DayCount | null;
  employees: number;
  label: (date: string) => string;
  onSelect: (date: string | null) => void;
  onViewDay: (date: string) => void;
}

type DayPanelProps = Readonly<{ day: DayCount; employees: number; title: string; onViewDay: (date: string) => void }>;

function Legend({ name, color }: Readonly<{ name: string; color: string }>) {
  return <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm" style={{ background: color }} />{name}</span>;
}

function DayPanel({ day, employees, title, onViewDay }: DayPanelProps) {
  const ui = useUiText();
  const noRecord = Math.max(0, employees - day.onTime - day.late);
  const rows = [["On time", day.onTime], ["Late", day.late], ["No record", noRecord]] as const;
  return (
    <section className={`${panelClass} flex flex-col`}>
      <div className={panelHeaderClass}><h2 className={panelTitleClass}>{title}</h2></div>
      <div className="flex flex-1 flex-col gap-3 p-5 text-sm">
        <div className="flex h-4 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
          <span style={{ flexGrow: day.onTime, background: ON_TIME_COLOR }} />
          <span style={{ flexGrow: day.late, background: LATE_COLOR }} />
          <span style={{ flexGrow: noRecord, background: NO_RECORD_COLOR }} />
        </div>
        {rows.map(([name, value]) => <p key={name} className="flex justify-between">{ui(name)}<strong>{value}</strong></p>)}
        <p className="flex justify-between border-t border-border pt-3 text-muted-foreground">
          {ui("Employees")}<strong className="text-foreground">{employees}</strong>
        </p>
        <button type="button" onClick={() => onViewDay(day.date)} className="mt-auto rounded-lg border border-border py-3 font-semibold text-foreground hover:bg-muted">
          {ui("View this day")}
        </button>
      </div>
    </section>
  );
}

export function DashboardDailyChart({ daily, selected, employees, label, onSelect, onViewDay }: Readonly<Props>) {
  const ui = useUiText();
  const chart = daily.length ? (
    <>
      <DashboardDayBars daily={daily} selectedDate={selected?.date} label={label} onSelect={onSelect} />
      <p className="mt-2 text-xs text-muted-foreground">{ui("Days without any record are left out.")}</p>
    </>
  ) : (
    <p className="py-16 text-center text-sm text-muted-foreground">{ui("No check-ins in this month.")}</p>
  );

  return (
    <div className={`grid gap-4 ${selected ? "lg:grid-cols-[minmax(0,1fr)_300px]" : ""}`}>
      <section className={panelClass}>
        <div className={panelHeaderClass}>
          <h2 className={panelTitleClass}>{ui("Daily Check-ins")}</h2>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <Legend name={ui("On time")} color={ON_TIME_COLOR} />
            <Legend name={ui("Late")} color={LATE_COLOR} />
            {selected && (
              <button type="button" onClick={() => onSelect(null)} className="rounded-lg border border-border px-3 py-1.5 font-medium text-foreground hover:bg-muted">
                {ui("Hide")} {label(selected.date)}
              </button>
            )}
          </div>
        </div>
        <div className="p-5">{chart}</div>
      </section>
      {selected && <DayPanel day={selected} employees={employees} title={label(selected.date)} onViewDay={onViewDay} />}
    </div>
  );
}
