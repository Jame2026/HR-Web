import { api } from "@/shared/lib/apiClient";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import type { Employee } from "../../../types";
import { isMovementCurrentEligible } from "./movementDisplayUtils";

const EXIT_ID_PREFIX = "exit-";

export type ExitRow = Record<string, any>;

export function isExitMovement(movement: Pick<EmployeeMovement, "id">): boolean {
  return movement.id.startsWith(EXIT_ID_PREFIX);
}

export function exitToMovement(row: ExitRow, now = new Date()): EmployeeMovement {
  const effectiveDate = String(row.last_working_day).slice(0, 10);
  const due = isMovementCurrentEligible({ effective_date: effectiveDate, application_status: "applied" }, now);
  return {
    id: `${EXIT_ID_PREFIX}${row.id}`,
    employee_id: row.employee_id,
    movement_type: "change_contract",
    title: "Exit",
    effective_date: effectiveDate,
    previous_values: {},
    new_values: {},
    created_at: row.created_at,
    application_status: due ? "applied" : "pending",
  };
}

function hasStatusDetails(movement: EmployeeMovement): boolean {
  return !isExitMovement(movement)
    && movement.application_status !== "pending"
    && movement.application_status !== "blocked"
    && Object.keys(movement.new_values || {}).length > 0;
}

function employeeDetails(employee: Partial<Employee>): Record<string, unknown> {
  return {
    division: employee.division,
    department: employee.department,
    role: employee.role || employee.position,
    employee_level: employee.employee_level,
    bu: employee.branches?.name,
    contract_type: employee.contract_type,
    contract_effective_date: employee.contract_effective_date,
    contract_end_date: employee.contract_end_date,
    site: employee.work_locations?.name || employee.site,
    employment_type: employee.employment_type,
    line_manager: employee.line_manager,
    head_of_department: employee.head_of_department,
    contract_rate: employee.contract_rate ?? employee.basic_salary,
    contract_rate_currency: employee.contract_rate_currency,
    contract_rate_after: employee.contract_rate_after,
    contract_rate_after_currency: employee.contract_rate_after_currency,
    payroll_structure: employee.payroll_structure,
  };
}

export function withLatestStatusOnExits(sorted: EmployeeMovement[], employee: Partial<Employee>): EmployeeMovement[] {
  return sorted.map((movement, index) => {
    if (!isExitMovement(movement)) return movement;
    const latest = sorted.slice(index + 1).find(hasStatusDetails);
    const changedSince = sorted.slice(0, index).some(hasStatusDetails);
    const details = latest?.new_values ?? (changedSince ? {} : employeeDetails(employee));
    return { ...movement, new_values: details };
  });
}

export async function fetchExitMovements(employeeId: string): Promise<EmployeeMovement[]> {
  const rows = await api.get<ExitRow[]>(`/hr/exits?employee_id=${encodeURIComponent(employeeId)}`);
  return (rows || [])
    .filter((row) => row.status !== "cancelled" && row.last_working_day)
    .map((row) => exitToMovement(row));
}
