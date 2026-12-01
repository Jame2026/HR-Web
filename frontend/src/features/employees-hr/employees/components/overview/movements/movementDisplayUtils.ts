import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";

export function formatDMY(dateStr?: string | null): string {
  if (!dateStr || dateStr.toLowerCase() === "never") return "Never";
  const parts = dateStr.split("T")[0].split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function displaySupervisorName(value?: string | null): string {
  const name = value?.trim();
  // Legacy supervisor fields sometimes contain a foreign key, not a name.
  return name && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(name) ? name : "-";
}

export function formatContractType(m: EmployeeMovement, _emp?: Employee): string {
  const values = m.new_values || {};
  const type = values.contract_type || "-";
  const start = values.contract_start_date || values.contract_effective_date;
  const end = values.contract_end_date;
  return start || end ? `${type} : ${start ? formatDMY(start) : "-"} - ${end ? formatDMY(end) : "-"}` : type;
}

export function formatMovementTitle(m: EmployeeMovement): string {
  if (m.title) return m.title;
  switch (m.movement_type) {
    case "pass_probation":
      return "Pass Probation";
    case "probation":
      return "Probation";
    case "transfer":
      return "Transfer";
    case "salary_adjustment":
      return "Salary Adjustment";
    case "promote":
      return "Promotion";
    case "demote":
      return "Demote";
    case "change_contract":
      return "Change Contract";
    default:
      return m.movement_type
        ? String(m.movement_type).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
        : "Movement";
  }
}

/**
 * Snapshot-shaped values built from the authoritative employee record.
 * Legacy movement snapshots were never applied to the employee row, so they can only
 * be shown as history, never as the employee's current details.
 */
export function employeeSnapshotValues(employee?: Partial<Employee> | null): Record<string, any> {
  if (!employee) return {};
  const emp = employee as Record<string, any>;
  const first = (...keys: string[]) => {
    for (const key of keys) {
      const value = emp[key];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return undefined;
  };
  return {
    division: first("division"),
    department: first("department"),
    position: first("position", "role"),
    role: first("role", "position"),
    employee_level: first("employee_level"),
    bu_full_name: first("bu_full_name") ?? emp.branches?.name,
    site: first("site") ?? emp.work_locations?.name,
    employment_type: first("employment_type"),
    supervisor: first("line_manager"),
    head_of_department: first("head_of_department"),
    contract_type: first("contract_type"),
    contract_effective_date: first("contract_effective_date", "start_date", "join_date"),
    contract_end_date: first("contract_end_date", "fdc_end_date"),
    basic_salary: first("basic_salary"),
    contract_rate: first("contract_rate"),
    contract_rate_after: first("contract_rate_after"),
    contract_rate_currency: first("contract_rate_currency"),
    contract_rate_after_currency: first("contract_rate_after_currency"),
    payroll_structure: first("payroll_structure"),
    contract_rate_frequency: first("contract_rate_frequency"),
    contract_rate_after_frequency: first("contract_rate_after_frequency"),
    rate_items: emp.rate_items,
  };
}

/**
 * Values to render for an employee on a movement card.
 * A movement is always a historical snapshot: render its own saved new_values and never
 * borrow today's employee row. Records with no stored snapshot render nothing.
 */
export function movementDisplayValues(
  movement: Pick<EmployeeMovement, "new_values">,
  _employee?: Partial<Employee> | null,
): Record<string, any> {
  const snapshot = movement.new_values;
  return snapshot && typeof snapshot === "object" && !Array.isArray(snapshot)
    ? (snapshot as Record<string, any>)
    : {};
}

// Historical fields must come only from the saved snapshot, never today's employee.
export function resolveMovementDisplayValues(m: EmployeeMovement, _emp?: Employee) {
  const values = m.new_values || {};
  return {
    site: values.site || values.target_branch_name || "-",
    department: values.department || values.target_department || "-",
    designation: values.role || values.new_role || values.position || "-",
    contractTypeStr: formatContractType(m),
    employeeType: values.employment_type || "-",
    supervisor: displaySupervisorName(values.supervisor || values.line_manager || values.target_reports_to),
    rawSalary: values.new_salary ?? values.salary ?? values.basic_salary ?? values.contract_rate ?? null,
    salaryFreq: values.contract_rate_frequency || values.salary_freq || "-",
    rawSalaryAfter: values.salary_after_contract ?? values.salary_after_probation ?? values.contract_rate_after ?? values.salary_after ?? null,
    salaryAfterFreq: values.contract_rate_after_frequency || values.salary_after_freq || "-",
  };
}

const cambodiaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Phnom_Penh", year: "numeric", month: "2-digit", day: "2-digit",
});

function businessDate(date: Date): string {
  const parts = cambodiaDate.formatToParts(date);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

export function isMovementCurrentEligible(
  movement: Pick<EmployeeMovement, "effective_date"> & { application_status?: string | null },
  now = new Date(),
): boolean {
  if (movement.application_status !== "applied" || !movement.effective_date) return false;
  const date = new Date(movement.effective_date);
  if (Number.isNaN(date.getTime())) return false;
  // Effective dates are business dates; timestamps are converted to Cambodia time.
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(movement.effective_date);
  if (dateOnly && date.toISOString().slice(0, 10) !== movement.effective_date) return false;
  const effectiveDay = dateOnly ? movement.effective_date : businessDate(date);
  return effectiveDay <= businessDate(now);
}

export function sortMovements(movements: EmployeeMovement[]): EmployeeMovement[] {
  return [...movements].sort((a, b) => {
    const time = (value?: string) => new Date(value || 0).getTime() || 0;
    return time(b.effective_date) - time(a.effective_date)
      || time(b.created_at) - time(a.created_at)
      || b.id.localeCompare(a.id);
  });
}

export function currentMovementId(movements: EmployeeMovement[], now = new Date()): string | undefined {
  return sortMovements(movements).find((movement) => isMovementCurrentEligible(movement, now))?.id;
}

/** Status badge text; records saved before application tracking have no status and get no badge. */
export function movementApplicationLabel(movement: { application_status?: string | null }): string {
  switch (movement.application_status) {
    case "applied": return "Applied";
    case "pending": return "Pending";
    case "blocked": return "Blocked";
    default: return "";
  }
}

export function buildInitialEmploymentRecord(emp: Employee): EmployeeMovement[] {
  const joinDate = emp.join_date || emp.start_date;
  if (!emp.id || !joinDate) return [];
  return [{
    id: `join-${emp.id}`,
    employee_id: emp.id,
    movement_type: "change_contract",
    title: "Join",
    effective_date: joinDate,
    previous_values: {},
    new_values: {},
    created_at: joinDate,
  }];
}

export function withOriginalJoin(movements: EmployeeMovement[], emp: Employee): EmployeeMovement[] {
  const hasJoin = movements.some((movement) =>
    movement.id === `join-${emp.id}` || movement.title?.trim().toLowerCase() === "join"
  );
  return sortMovements(hasJoin ? movements : [...movements, ...buildInitialEmploymentRecord(emp)]);
}
