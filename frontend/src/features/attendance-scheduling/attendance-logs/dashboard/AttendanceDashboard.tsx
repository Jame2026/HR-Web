import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3, Calendar, CalendarDays, ClipboardList, Clock, Download, Pencil, Printer, RefreshCw,
  Smartphone, UserCheck, UserX, Users, type LucideIcon,
} from "lucide-react";
import { useUiText } from "@/hooks/useUiText";
import { usePermissions } from "@/features/auth/hooks/usePermissions";
import { todayYMD } from "@/lib/date";
import type { AttendanceRecord, Employee } from "../types";
import { buildDashboard, dashboardMonths, daysInMonth, departmentNames } from "./dashboardMetrics";
import { DashboardDailyChart } from "./DashboardDailyChart";
import { panelClass, panelHeaderClass, panelTitleClass } from "./dashboardStyles";

interface Props {
  records: AttendanceRecord[];
  employees: Employee[];
  targetBranch: string | null;
  onRefresh: () => void;
  onViewLog: (date?: string) => void;
}

const actionClass = "inline-flex items-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted dark:bg-slate-900";
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

function HeadlineCard({ icon: Icon, label, value, detail, color }: Readonly<{ icon: LucideIcon; label: string; value: ReactNode; detail: string; color: string }>) {
  return (
    <div className="flex items-center gap-4 rounded-2xl p-5 text-white" style={{ background: color }}>
      <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-white" style={{ color }}><Icon className="size-7" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-3xl font-bold leading-tight">{value}</p>
        <p className="text-sm text-white/90">{detail}</p>
      </div>
    </div>
  );
}

function DetailCard({ icon: Icon, label, value, detail, tone, action }: Readonly<{ icon: LucideIcon; label: string; value: ReactNode; detail: string; tone: string; action?: ReactNode }>) {
  return (
    <div className={`${panelClass} p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-3xl font-bold text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
        <span className={`flex size-14 items-center justify-center rounded-xl ${tone}`}><Icon className="size-6" aria-hidden="true" /></span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
        <span>{detail}</span>{action}
      </div>
    </div>
  );
}

export function AttendanceDashboard({ records, employees, targetBranch, onRefresh, onViewLog }: Readonly<Props>) {
  const ui = useUiText();
  const { can } = usePermissions();
  const today = todayYMD();
  const months = useMemo(() => dashboardMonths(records, today), [records, today]);
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const [department, setDepartment] = useState("all");
  // undefined follows the latest day; null means the day panel was hidden.
  const [chosenDay, setChosenDay] = useState<string | null | undefined>(undefined);

  // The newest month with check-ins is the useful default, even early in a new month.
  const latestRecorded = useMemo(() => records.reduce((best, r) => (r.clock_in && r.date > best ? r.date : best), ""), [records]);
  const month = chosenMonth ?? (latestRecorded.slice(0, 7) || today.slice(0, 7));
  const scoped = useMemo(
    () => (targetBranch && UUID.test(targetBranch) ? employees.filter((e) => e.branch_id === targetBranch) : employees),
    [employees, targetBranch],
  );
  const data = useMemo(() => buildDashboard({ records, employees: scoped, month, department, today }), [records, scoped, month, department, today]);
  const selected = chosenDay === null ? null : data.daily.find((d) => d.date === chosenDay) ?? data.daily.at(-1) ?? null;

  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(`${date}T00:00:00Z`));
  const dayLabel = (date: string) => format(date, { day: "numeric", month: "short" });
  const monthName = format(`${month}-01`, { month: "long", year: "numeric" });
  const onLastDay = data.lastDay ? `${ui("On")} ${dayLabel(data.lastDay)}` : ui("No check-ins yet");

  const download = async () => {
    const XLSX = await import("xlsx");
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(data.daily.map((d) => ({ Date: d.date, "On time": d.onTime, Late: d.late }))), "Daily check-ins");
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(data.departments.map((d) => ({ Department: d.name, "On time %": d.rate }))), "Departments");
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(data.review.map((r) => ({
      Employee: r.name, Department: r.department, Date: r.date, Issue: r.lateMinutes === null ? "Missing check-out" : "Late", "Late minutes": r.lateMinutes ?? "",
    }))), "Needs review");
    XLSX.writeFile(book, `attendance_dashboard_${month}.xlsx`);
  };

  const issue = (minutes: number | null) => {
    if (minutes === null) return ui("Missing check-out");
    const hours = Math.floor(minutes / 60);
    return `${ui("Late")} ${hours ? `${hours}h ` : ""}${minutes % 60}m`;
  };
  const linkButton = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="font-medium text-foreground underline underline-offset-2">{label}</button>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{ui("Attendance Dashboard")}</h1>
          <p className="text-sm text-muted-foreground">
            1–{daysInMonth(month)} {monthName}{data.lastDay && ` · ${ui("Last record")}: ${dayLabel(data.lastDay)}`}
          </p>
        </div>
        <div className="flex gap-3 print:hidden">
          <button type="button" onClick={() => { void download(); }} className={actionClass} aria-label={ui("Download")}><Download className="size-5" /></button>
          <button type="button" onClick={onRefresh} className={actionClass} aria-label={ui("Refresh")}><RefreshCw className="size-5" /></button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            <Printer className="size-4" />{ui("Print")}
          </button>
        </div>
      </header>

      <div className={`${panelClass} flex flex-wrap items-center justify-between gap-3 p-4 print:hidden`}>
        <div className="flex flex-wrap gap-3">
          {(can("time-requests") || can("attendance")) && (
            <Link to="/attendance?view=time-requests" className={actionClass}><Pencil className="size-4 text-primary" />{ui("Correct Record")}</Link>
          )}
          <button type="button" onClick={() => onViewLog()} className={actionClass}><ClipboardList className="size-4 text-emerald-700" />{ui("Attendance Log")}</button>
          {can("leave") && <Link to="/leave" className={actionClass}><Calendar className="size-4 text-amber-700" />{ui("Leave Requests")}</Link>}
        </div>
        <div className="flex flex-wrap gap-3">
          <select aria-label={ui("Department")} value={department} onChange={(e) => setDepartment(e.target.value)} className={actionClass}>
            <option value="all">{ui("All departments")}</option>
            {departmentNames(scoped).map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select aria-label={ui("Month")} value={month} onChange={(e) => { setChosenMonth(e.target.value); setChosenDay(undefined); }} className={actionClass}>
            {months.map((value) => <option key={value} value={value}>{format(`${value}-01`, { month: "long", year: "numeric" })}</option>)}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HeadlineCard icon={Users} color="#6633ee" label={ui("Total Employees")} value={data.employees} detail={ui("In this period")} />
        <HeadlineCard icon={UserCheck} color="#00857a" label={ui("Checked In")} value={data.checkedIn} detail={onLastDay} />
        <HeadlineCard icon={BarChart3} color="#033050" label={ui("On-time Rate")} value={`${data.onTimeRate}%`} detail={`${data.onTime} / ${data.records} ${ui("records")}`} />
        <HeadlineCard icon={UserX} color="#0866ff" label={ui("No Record")} value={data.noRecord} detail={onLastDay} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DetailCard icon={Clock} tone="bg-amber-50 text-amber-700" label={ui("Late Arrivals")} value={data.late} detail={`${data.lateShare}% ${ui("of records")}`} action={linkButton(ui("View All"), () => onViewLog())} />
        <DetailCard icon={ClipboardList} tone="bg-emerald-50 text-emerald-700" label={ui("Attendance Records")} value={data.records} detail={monthName} action={linkButton(ui("View All"), () => onViewLog())} />
        <DetailCard icon={CalendarDays} tone="bg-blue-50 text-blue-700" label={ui("Days Tracked")} value={data.daysTracked} detail={`/ ${daysInMonth(month)} ${ui("days")}`} />
        <DetailCard icon={Smartphone} tone="bg-red-50 text-red-700" label={ui("Days Without Any Record")} value={data.daysWithoutRecord} detail={ui("Up to today")}
          action={can("terminal") ? <Link to="/terminal/devices" className="font-medium text-foreground underline underline-offset-2">{ui("Check Devices")}</Link> : undefined} />
      </div>

      <DashboardDailyChart daily={data.daily} selected={selected} employees={data.employees} label={dayLabel} onSelect={setChosenDay} onViewDay={onViewLog} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section className={panelClass}>
          <div className={panelHeaderClass}><h2 className={panelTitleClass}>{ui("On-time by Department")}</h2></div>
          <ul className="space-y-3 p-5 text-sm">
            {data.departments.map((item) => (
              <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_40%_3rem] items-center gap-3">
                <span className="truncate">{item.name}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[#12a875]" style={{ width: `${item.rate}%` }} /></span>
                <strong className="text-right">{item.rate}%</strong>
              </li>
            ))}
            {data.departments.length === 0 && <li className="text-muted-foreground">{ui("No check-ins in this month.")}</li>}
          </ul>
        </section>

        <section className={panelClass}>
          <div className={panelHeaderClass}>
            <h2 className={panelTitleClass}>{ui("Needs Review")}</h2>
            <span className="text-sm print:hidden">{linkButton(ui("View All"), () => onViewLog())}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr className="border-b border-border">
                  {["Employee", "Department", "Date", "Issue"].map((heading) => <th key={heading} className="px-5 py-3 font-medium last:text-right">{ui(heading)}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.review.slice(0, 5).map((item) => (
                  <tr key={`${item.employeeId}-${item.date}`} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-semibold">{item.name}</td>
                    <td className="px-5 py-3">{item.department}</td>
                    <td className="whitespace-nowrap px-5 py-3">{dayLabel(item.date)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">{issue(item.lateMinutes)}</td>
                  </tr>
                ))}
                {data.review.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">{ui("Nothing to review.")}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
