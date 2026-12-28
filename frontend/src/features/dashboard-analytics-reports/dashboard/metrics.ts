import { isAbsentStatus, isLateStatus, isPresentStatus } from "../analytics/deriveAnalytics.ts";

interface Employee { id: string; join_date: string | null; department: string | null }
interface Leave { employee_id: string; status: string; start_date: string; end_date: string }
interface Pay { month: string; net_pay: number; status: string }
export interface BranchData {
  employees?: Employee[];
  jobs?: { status: string }[];
  leaveRequests?: Leave[];
  payroll?: Pay[];
}
export interface HeadcountRow { status: string; department: string | null }
export interface RecordRow { employee_id: string; status: string; date: string }

export function workforce(data: BranchData, today: string, salary: boolean) {
  if (!data || typeof data !== "object") throw new Error("Missing branch data");
  const month = today?.slice(0, 7);
  if (!month) throw new Error("Missing business date");
  const staff = data.employees;
  const leave = data.leaveRequests;
  const onLeave = leave?.filter(row => (row.status === "approved" || row.status === "recorded") &&
    row.start_date.slice(0, 10) <= today && row.end_date.slice(0, 10) >= today);
  const payments = salary ? data.payroll?.filter(row => row.month === month && row.status === "paid") : undefined;
  return {
    employees: staff?.length,
    hires: staff?.filter(row => row.join_date?.startsWith(month) && row.join_date.slice(0, 10) <= today).length,
    departments: staff && new Set(staff.map(row => row.department).filter(Boolean)).size,
    jobs: data.jobs?.filter(row => row.status === "active").length,
    onLeave: onLeave && new Set(onLeave.map(row => row.employee_id)).size,
    pending: leave?.filter(row => row.status === "pending").length,
    payroll: payments?.reduce((total, row) => total + row.net_pay, 0),
    paid: payments?.length,
  };
}

export function headcount(rows: HeadcountRow[]) {
  if (!Array.isArray(rows) || rows.length >= 10000) throw new Error("Incomplete headcount report");
  const active = rows.filter(row => row.status === "active");
  return {
    employees: active.length,
    departments: new Set(active.map(row => row.department).filter(Boolean)).size,
  };
}

function attended(status: string) {
  return isPresentStatus(status) || isLateStatus(status);
}

export function attendance(rows: RecordRow[], year: number, today: string) {
  if (!Array.isArray(rows) || rows.length >= 10000) throw new Error("Incomplete attendance report");
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: index, present: 0, leave: 0, absent: 0,
  }));
  const present = new Set<string>();
  for (const row of rows) {
    const date = row.date?.slice(0, 10);
    if (!date?.startsWith(year + "-") || date > today) continue;
    const bucket = months[Number(date?.slice(5, 7)) - 1];
    if (!bucket) throw new Error("Invalid attendance month");
    if (attended(row.status)) {
      bucket.present++;
      if (date === today) present.add(row.employee_id);
    } else if (row.status === "leave") bucket.leave++;
    else if (isAbsentStatus(row.status)) bucket.absent++;
  }
  return { months, present: present.size, empty: rows.length === 0 };
}

export function percent(count?: number, total?: number) {
  if (count == null || !total) return undefined;
  return Math.round(100 * count / total) + "%";
}
