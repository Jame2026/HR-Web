import type { FullEmployee } from "@/features/attendance-scheduling";

/** Most employees one mission save can include, main employee included (the server enforces the same limit). */
export const MISSION_EMPLOYEE_LIMIT = 100;

/** Value of the Business Unit filter that shows every BU. */
export const ALL_BUSINESS_UNITS = "all";

type PickerEmployee = FullEmployee & { bu_full_name?: string | null };

/** The employee's Business Unit name, falling back to their branch name. */
export function employeeBusinessUnit(employee: PickerEmployee): string {
  return employee.bu_full_name?.trim() || employee.branches?.name?.trim() || "";
}

/** Sorted, distinct Business Unit names among the employees. */
export function businessUnitOptions(employees: FullEmployee[]): string[] {
  return [...new Set(employees.map(employeeBusinessUnit).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

/** True when the employee is in the chosen Business Unit, or when every BU is chosen. */
export function inBusinessUnit(employee: FullEmployee, businessUnit: string): boolean {
  return businessUnit === ALL_BUSINESS_UNITS || employeeBusinessUnit(employee) === businessUnit;
}

/** How many more team members can be added: the main employee takes one place. */
export function remainingTeamSlots(selectedCount: number): number {
  return Math.max(0, MISSION_EMPLOYEE_LIMIT - 1 - selectedCount);
}
