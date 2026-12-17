import type { Employee } from "../types";
import type { LeaveTypePolicyConfig } from "../services/leaveSettingsService";

export type EmployeeWorkStatusKey = "probation" | "intern" | "employed";

export interface EmployeeWorkStatus {
  key: EmployeeWorkStatusKey;
  label: string;
  badgeClass: string;
}

export type ProbationPolicy = Pick<LeaveTypePolicyConfig, "require_probation_confirmation" | "probation_length_months">;

type EmployeeStatusFacts = Pick<
  Employee,
  "contract_type" | "employment_type" | "employee_level" | "hiring_status" | "status" | "join_date" | "start_date" | "al_confirmed_at"
>;

const PROBATION_STATUS: EmployeeWorkStatus = { key: "probation", label: "Probation", badgeClass: "bg-amber-500" };
const INTERN_STATUS: EmployeeWorkStatus = { key: "intern", label: "Intern", badgeClass: "bg-sky-600" };
const EMPLOYED_STATUS: EmployeeWorkStatus = { key: "employed", label: "Employed", badgeClass: "bg-[#10b981]" };

export function isFullTimeEmploymentType(employmentType?: string | null): boolean {
  const normalized = (employmentType || "").replace(/[\s_-]+/g, "").toLowerCase();
  return normalized === "" || normalized === "fulltime";
}

function localTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function addMonthsIso(dateIso: string, months: number): string {
  const [year, month, day] = dateIso.split("-").map(Number);
  const targetMonthIndex = month - 1 + months;
  const lastDay = new Date(Date.UTC(year, targetMonthIndex + 1, 0)).getUTCDate();
  const target = new Date(Date.UTC(year, targetMonthIndex, Math.min(day, lastDay)));
  return target.toISOString().slice(0, 10);
}

export function probationEndDate(employee: EmployeeStatusFacts, policy: ProbationPolicy): string | null {
  const joined = (employee.start_date || employee.join_date || "").slice(0, 10);
  const months = policy.probation_length_months ?? 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joined) || months <= 0) return null;
  return addMonthsIso(joined, months);
}

export function isEmployeeOnProbation(
  employee: EmployeeStatusFacts | null | undefined,
  policy: ProbationPolicy | null | undefined,
  todayIso: string = localTodayIso()
): boolean {
  if (!employee || !policy?.require_probation_confirmation) return false;
  if (!isFullTimeEmploymentType(employee.employment_type)) return false;
  if (employee.al_confirmed_at) return false;
  const endDate = probationEndDate(employee, policy);
  return endDate === null || todayIso < endDate;
}

function isInternEmployee(employee: EmployeeStatusFacts): boolean {
  return [employee.contract_type, employee.employment_type, employee.employee_level, employee.hiring_status, employee.status]
    .some((value) => /intern|trainee/.test((value || "").trim().toLowerCase()));
}

export function getEmployeeWorkStatus(
  employee: EmployeeStatusFacts | null | undefined,
  policy: ProbationPolicy | null | undefined,
  todayIso?: string
): EmployeeWorkStatus {
  if (isEmployeeOnProbation(employee, policy, todayIso)) return PROBATION_STATUS;
  if (employee && isInternEmployee(employee)) return INTERN_STATUS;
  return EMPLOYED_STATUS;
}
