import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { DailyReportEntryRow, type WorkLog } from "./DailyReportEntryRow";
import { fmtDateLabel } from "./dailyReportUtils";

interface DailyReportDayViewProps {
  dayLogs: WorkLog[];
  onEdit: (log: WorkLog) => void;
}

export function DailyReportDayView({ dayLogs, onEdit }: DailyReportDayViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs">
      <div className="grid grid-cols-[110px_1fr] sm:grid-cols-[110px_1.2fr_1fr] gap-3 px-4 py-2 bg-muted text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
        <span>{$ui("Time")}</span>
        <span>{$ui("Activity")}</span>
        <span className="hidden sm:block">{$ui("Notes")}</span>
      </div>
      {dayLogs.length ? (
        dayLogs.map((l) => <DailyReportEntryRow key={l.id} log={l} onEdit={onEdit} />)
      ) : (
        <p className="text-center py-10 text-muted-foreground text-[13px]">{$ui("No entries for this day yet.")}</p>
      )}
    </div>
  );
}

interface DailyReportWeekViewProps {
  weekDays: string[];
  logs: WorkLog[];
  onAdd: (date?: string) => void;
  onEdit: (log: WorkLog) => void;
}

export function DailyReportWeekView({ weekDays, logs, onAdd, onEdit }: DailyReportWeekViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3">
      {weekDays.map((ymd) => {
        const dayEntries = logs.filter((l) => l.log_date === ymd);
        return (
          <div
            key={ymd}
            className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs"
          >
            <div className="flex items-center justify-between px-4 py-2 bg-muted border-b border-gray-50 dark:border-slate-800">
              <span className="text-[12px] font-semibold text-foreground">
                {fmtDateLabel(ymd)}
              </span>
              <button
                onClick={() => onAdd(ymd)}
                className="text-primary dark:text-blue-400 text-[11px] font-semibold hover:underline cursor-pointer"
              >{$ui("+ Add")}</button>
            </div>
            {dayEntries.length ? (
              dayEntries.map((l) => <DailyReportEntryRow key={l.id} log={l} onEdit={onEdit} />)
            ) : (
              <p className="text-center py-4 text-muted-foreground text-[12px]">{$ui("No entries")}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface DailyReportMonthViewProps {
  monthDays: string[];
  logs: WorkLog[];
  onEdit: (log: WorkLog) => void;
}

export function DailyReportMonthView({ monthDays, logs, onEdit }: DailyReportMonthViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3">
      {monthDays.length === 0 && (
        <p className="text-center py-10 text-muted-foreground text-[13px] bg-white border border-border rounded-xl shadow-2xs">{$ui("No entries this month yet.")}</p>
      )}
      {monthDays.map((ymd) => {
        const dayEntries = logs.filter((l) => l.log_date === ymd);
        return (
          <div
            key={ymd}
            className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs"
          >
            <div className="px-4 py-2 bg-muted border-b border-gray-50 dark:border-slate-800 text-[12px] font-semibold text-foreground">
              {fmtDateLabel(ymd)}
            </div>
            {dayEntries.map((l) => (
              <DailyReportEntryRow key={l.id} log={l} onEdit={onEdit} />
            ))}
          </div>
        );
      })}
    </div>
  );
}

interface MonthSummaryItem {
  label: string;
  entries: number;
  hours: number;
}

interface DailyReportYearViewProps {
  monthSummary: MonthSummaryItem[];
}

export function DailyReportYearView({ monthSummary }: DailyReportYearViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] min-w-[340px]">
          <thead>
            <tr className="border-b border-border text-left text-[11px] text-muted-foreground uppercase tracking-wide bg-muted">
              <th className="px-4 py-3">{$ui("Month")}</th>
              <th className="px-4 py-3">{$ui("Entries")}</th>
              <th className="px-4 py-3">{$ui("Hours Logged")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
            {monthSummary.map((m) => (
              <tr
                key={m.label}
                className="hover:bg-accent transition-colors"
              >
                <td className="px-4 py-2.5 font-medium text-foreground">{$ui(m.label)}</td>
                <td className="px-4 py-2.5 text-foreground">{m.entries}</td>
                <td className="px-4 py-2.5 text-foreground">{m.hours}h</td>
              </tr>
            ))}
            <tr className="bg-muted font-semibold">
              <td className="px-4 py-2.5 text-foreground">{$ui("Total")}</td>
              <td className="px-4 py-2.5 text-foreground">
                {$ui(monthSummary.reduce((s, m) => s + m.entries, 0))}
              </td>
              <td className="px-4 py-2.5 text-foreground">
                {Math.round(monthSummary.reduce((s, m) => s + m.hours, 0) * 10) / 10}h
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
