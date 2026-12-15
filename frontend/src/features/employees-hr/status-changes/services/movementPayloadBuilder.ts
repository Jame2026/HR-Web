import type { MovementFormData } from "../types";
import type { EmployeeRateItem } from "@/features/employees-hr/employees/types";
import { calculateContractEndDate, getContractPeriodMonths } from "@/features/employees-hr/employees/utils/contractDateUtils";

export interface MovementEmployeeInput {
  id: string;
  first_name: string;
  last_name: string;
  role?: string | null;
  position?: string | null;
  division?: string | null;
  department?: string | null;
  branch_id?: string | null;
  default_work_location_id?: string | null;
  status?: string | null;
  branches?: { name: string } | null;
  work_locations?: { name: string } | null;
  avatar_url?: string | null;
  basic_salary?: number | string | null;
  contract_rate?: number | string | null;
  contract_rate_after?: number | string | null;
  rate_items?: EmployeeRateItem[] | null;
  contract_type?: string | null;
  contract_effective_date?: string | null;
  contract_end_date?: string | null;
  contract_rate_currency?: string | null;
  contract_rate_frequency?: string | null;
  contract_rate_after_currency?: string | null;
  contract_rate_after_frequency?: string | null;
  payroll_structure?: string | null;
  bu_full_name?: string | null;
  site?: string | null;
  employment_type?: string | null;
  employee_level?: string | null;
  reports_to?: string | null;
  line_manager?: string | null;
  head_of_department?: string | null;
  head_of_department_id?: string | null;
  contract_remark?: string | null;
  join_date?: string | null;
  start_date?: string | null;
  updated_at?: string | null;
}

// Verified employees schema fields only. Joining dates and arbitrary snapshot keys are never writable.
export const MOVEMENT_EMPLOYEE_FIELDS = [
  "status", "branch_id", "bu_full_name", "site", "default_work_location_id", "division",
  "department", "position", "role", "employment_type", "employee_level", "reports_to",
  "line_manager", "head_of_department", "head_of_department_id", "contract_type",
  "contract_effective_date", "contract_end_date", "contract_remark", "basic_salary",
  "contract_rate", "contract_rate_currency", "contract_rate_frequency", "contract_rate_after",
  "contract_rate_after_currency", "contract_rate_after_frequency", "payroll_structure", "rate_items",
] as const;

export function sameMovementValue(a: unknown, b: unknown): boolean {
  if (a == null || a === "") return b == null || b === "";
  if (b == null || b === "") return false;
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b);
  if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b);
  return String(a) === String(b);
}

export function diffEmployeeChanges(values: Record<string, unknown>, baseline: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(MOVEMENT_EMPLOYEE_FIELDS
    .filter((key) => values[key] !== undefined && !sameMovementValue(values[key], baseline[key]))
    .map((key) => [key, values[key]]));
}

/** Also reads old display aliases, without treating start_date as the employee's joining date. */
export function canonicalMovementValues(values: Record<string, any>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const aliases: Record<string, string[]> = {
    basic_salary: ["basic_salary", "new_salary", "salary"],
    contract_rate: ["contract_rate", "new_salary", "basic_salary", "salary"],
    contract_rate_after: ["contract_rate_after", "salary_after_contract", "salary_after_probation"],
    payroll_structure: ["payroll_structure", "salary_type"],
    contract_rate_currency: ["contract_rate_currency", "currency"],
    contract_effective_date: ["contract_effective_date", "contract_start_date"],
    default_work_location_id: ["default_work_location_id", "work_location_id"],
    bu_full_name: ["bu_full_name", "bu", "branch_name"],
    line_manager: ["line_manager", "supervisor"],
    employment_type: ["employment_type", "employee_type"],
    position: ["position", "designation", "role"],
    role: ["role", "position", "designation"],
  };
  for (const key of MOVEMENT_EMPLOYEE_FIELDS) {
    const source = (aliases[key] || [key]).find((alias) => values[alias] !== undefined);
    if (source) result[key] = values[source];
  }
  return result;
}

export interface MovementChanges {
  title: string;
  prev: Record<string, any>;
  next: Record<string, any>;
  employeeUpdates: Record<string, unknown>;
}

export function buildMovementChanges(form: MovementFormData, employee: MovementEmployeeInput): MovementChanges {
  const next: Record<string, any> = {};
  const updates: Record<string, unknown> = {};
  const put = (key: string, value: unknown, aliases: string[] = []) => {
    if (value === undefined) return;
    const normalized = value === "" ? null : value;
    if (typeof normalized === "number" && !Number.isFinite(normalized)) throw new Error(`Invalid numeric value for ${key}.`);
    updates[key] = normalized;
    next[key] = normalized;
    for (const alias of aliases) next[alias] = normalized;
  };
  const title = form.title || ({
    probation: `Probation Period Set (${form.probation_months ?? 3} Months)`,
    pass_probation: "Passed Probation Confirmation",
    transfer: "Inter-Branch / Department Transfer",
    promote: `Promotion to ${form.new_role || "Higher Role"}`,
    demote: `Reclassification to ${form.demote_new_role || "Adjusted Role"}`,
    salary_adjustment: `Salary Adjustment (${form.adjustment_type || "Merit Review"})`,
    change_contract: `Contract Renewal / Type Change (${form.contract_type || "Standard"})`,
  })[form.movement_type];

  if (form.movement_type === "probation") {
    put("status", "probation");
    next.probation_months = form.probation_months ?? 3;
    next.probation_end_date = form.probation_end_date;
  } else if (form.movement_type === "pass_probation") {
    put("status", "active");
    next.rating = form.rating || "Good Performance";
  }
  // annual_leave_entitlement is not in the current employees schema; do not substitute annual_leave_days.
  put("branch_id", form.target_branch_id);
  put("bu_full_name", form.bu_full_name !== undefined ? form.bu_full_name : form.bu);
  put("site", form.site);
  put("default_work_location_id", form.target_work_location_id);
  put("division", form.division);
  put("department", form.department !== undefined ? form.department : form.target_department);
  const positionKey = (["position", "designation", "new_role", "demote_new_role", "confirmed_role"] as const).find((key) => form[key] !== undefined);
  const position = positionKey ? form[positionKey] : undefined;
  put("position", position);
  put("role", position);
  put("employment_type", form.employee_type);
  put("employee_level", form.employee_level !== undefined ? form.employee_level : form.new_grade);
  put("reports_to", form.target_reports_to);
  put("line_manager", form.supervisor, ["supervisor"]);
  put("head_of_department", form.head_of_department);
  put("head_of_department_id", form.head_of_department_id);
  put("contract_type", form.contract_type);
  put("contract_effective_date", form.contract_start_date, ["contract_start_date"]);
  put("contract_end_date", form.contract_end_date);
  if (form.contract_type) {
    const periodMonths = getContractPeriodMonths(form.contract_type);
    if (periodMonths == null) put("contract_end_date", null);
    else if (form.contract_end_date === undefined && form.contract_start_date) {
      const end = calculateContractEndDate(form.contract_start_date, periodMonths);
      if (end) put("contract_end_date", end);
    }
  }
  const salary = form.salary !== undefined ? form.salary : form.new_salary;
  put("basic_salary", salary, ["salary", "new_salary"]);
  put("contract_rate", salary);
  put("payroll_structure", form.salary_type, ["salary_type"]);
  put("contract_rate_currency", form.currency);
  put("contract_rate_frequency", form.salary_freq);
  put("contract_rate_after", form.salary_after, ["salary_after_contract", "salary_after_probation"]);
  put("contract_rate_after_currency", form.salary_after_currency);
  put("contract_rate_after_frequency", form.salary_after_freq);
  put("rate_items", form.rate_items);
  put("contract_remark", form.contract_remark);
  if (form.new_grade !== undefined) next.grade = form.new_grade;
  if (form.salary_increase !== undefined) next.salary_increase = form.salary_increase;
  if (form.demote_reason !== undefined) next.reason = form.demote_reason;
  if (form.adjustment_type !== undefined) next.adjustment_type = form.adjustment_type;

  // employees.site is a denormalized text column that can drift from the employee's
  // actual default_work_location_id (the join is the source of truth, same as what the
  // import parser falls back to). Baseline off the stale column would make "site" look
  // changed while "default_work_location_id" looks unchanged, sending a bare site-name
  // change the server then fails to re-resolve within the employee's own branch.
  const baseline = { ...employee, site: employee.work_locations?.name ?? employee.site };
  const employeeUpdates = diffEmployeeChanges(updates, baseline);
  const prev = Object.fromEntries(Object.keys(updates).map((key) => [key, baseline[key as keyof MovementEmployeeInput] ?? null]));
  return { title, prev, next, employeeUpdates };
}
