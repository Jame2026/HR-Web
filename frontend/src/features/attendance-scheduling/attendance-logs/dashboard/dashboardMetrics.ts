/** Figures for the attendance dashboard, derived from the records the attendance page already loaded. */
export interface DashboardRecord {
  employee_id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes?: number | null;
  late_exempt?: boolean | null;
}

export interface DashboardEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  department?: string | null;
  status?: string | null;
  branch_id?: string | null;
}

export interface DayCount { date: string; onTime: number; late: number }
export interface ReviewItem { employeeId: string; name: string; department: string; date: string; lateMinutes: number | null }

const LEFT_EMPLOYMENT = new Set(["inactive", "suspended", "exited"]);
export const NO_DEPARTMENT = "No department";

const dayOf = (record: DashboardRecord) => record.date.slice(0, 10);
const departmentOf = (employee?: DashboardEmployee) => employee?.department?.trim() || NO_DEPARTMENT;
export const isLateRecord = (record: DashboardRecord) =>
  !record.late_exempt && (record.status === "late" || (record.late_minutes ?? 0) > 0);
const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
const nameOf = (employee: DashboardEmployee) => employee.display_name?.trim() || `${employee.first_name} ${employee.last_name}`.trim();

export const daysInMonth = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();

/** Months that can be shown: every month with a check-in, plus the current one. Newest first. */
export function dashboardMonths(records: DashboardRecord[], today: string): string[] {
  const months = new Set(records.filter((record) => record.clock_in).map((record) => record.date.slice(0, 7)));
  months.add(today.slice(0, 7));
  return [...months].sort((a, b) => b.localeCompare(a));
}

interface Input {
  records: DashboardRecord[];
  employees: DashboardEmployee[];
  month: string;
  department: string;
  today: string;
}

export function buildDashboard({ records, employees, month, department, today }: Input) {
  const inMonth = records.filter((record) => record.clock_in && record.date.startsWith(month));
  const recorded = new Set(inMonth.map((record) => record.employee_id));
  // Someone who has since left still counts for a month they worked in.
  const people = employees.filter((employee) =>
    (recorded.has(employee.id) || !LEFT_EMPLOYMENT.has(employee.status?.toLowerCase() ?? ""))
    && (department === "all" || departmentOf(employee) === department));
  const byId = new Map(people.map((employee) => [employee.id, employee]));
  const rows = inMonth.filter((record) => byId.has(record.employee_id));

  const days = new Map<string, { onTime: Set<string>; late: Set<string> }>();
  const departments = new Map<string, { total: number; onTime: number }>();
  for (const record of rows) {
    const day = days.get(dayOf(record)) ?? { onTime: new Set<string>(), late: new Set<string>() };
    days.set(dayOf(record), day);
    day[isLateRecord(record) ? "late" : "onTime"].add(record.employee_id);
    const name = departmentOf(byId.get(record.employee_id));
    const tally = departments.get(name) ?? { total: 0, onTime: 0 };
    departments.set(name, { total: tally.total + 1, onTime: tally.onTime + (isLateRecord(record) ? 0 : 1) });
  }

  const daily: DayCount[] = [...days]
    .map(([date, counts]) => ({
      date, late: counts.late.size,
      onTime: [...counts.onTime].filter((id) => !counts.late.has(id)).length,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lastDay = daily.at(-1)?.date ?? null;
  const last = daily.at(-1);
  const checkedIn = last ? last.onTime + last.late : 0;
  const late = rows.filter(isLateRecord).length;
  const elapsedDays = month === today.slice(0, 7) ? Number(today.slice(8, 10)) : daysInMonth(month);

  const review: ReviewItem[] = rows
    // An open punch on the newest day may simply be someone still at work.
    .filter((record) => isLateRecord(record) || (!record.clock_out && dayOf(record) < (lastDay ?? "")))
    .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))
    .map((record) => {
      const employee = byId.get(record.employee_id)!;
      return {
        employeeId: record.employee_id, name: nameOf(employee), department: departmentOf(employee), date: dayOf(record),
        lateMinutes: isLateRecord(record) ? record.late_minutes ?? 0 : null,
      };
    });

  return {
    employees: people.length,
    records: rows.length,
    late,
    onTime: rows.length - late,
    onTimeRate: percent(rows.length - late, rows.length),
    lateShare: percent(late, rows.length),
    lastDay,
    checkedIn,
    noRecord: lastDay ? people.length - checkedIn : people.length,
    daysTracked: daily.length,
    daysWithoutRecord: Math.max(0, elapsedDays - daily.filter((day) => Number(day.date.slice(8, 10)) <= elapsedDays).length),
    daily,
    departments: [...departments]
      .map(([name, tally]) => ({ name, rate: percent(tally.onTime, tally.total) }))
      .sort((a, b) => a.rate - b.rate || a.name.localeCompare(b.name)),
    review,
  };
}

export function departmentNames(employees: DashboardEmployee[]): string[] {
  return [...new Set(employees.map(departmentOf))].sort((a, b) => a.localeCompare(b));
}
