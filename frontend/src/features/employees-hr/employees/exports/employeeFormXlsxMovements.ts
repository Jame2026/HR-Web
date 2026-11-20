import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { isMovementCurrentEligible } from "../components/overview/movements/movementDisplayUtils";

type MovementCellValue = string | number | boolean | null | undefined;

const present = (...values: MovementCellValue[]) => values.find(value => value !== undefined && value !== null && value !== "") ?? "";
const hasOwn = (values: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(values, key);

function orderedMovements(movements: EmployeeMovement[] | null | undefined): EmployeeMovement[] {
  return [...(movements || [])].sort((left, right) =>
    left.effective_date.localeCompare(right.effective_date) ||
    left.created_at.localeCompare(right.created_at) ||
    left.id.localeCompare(right.id)
  );
}

export function findJoinMovement(movements: EmployeeMovement[] | null | undefined): EmployeeMovement | undefined {
  return orderedMovements(movements).find(movement => movement.title?.trim().toLowerCase() === "join");
}

/**
 * Snapshot of the current applied change status: effective by today, never Join, pending, blocked,
 * legacy, or future. This mirrors the profile's Joining Info and its Join-record fallback.
 */
export function latestAppliedMovementValues(movements: EmployeeMovement[] | null | undefined): Record<string, MovementCellValue> | undefined {
  const latest = [...(movements || [])]
    .filter(movement => movement.title?.trim().toLowerCase() !== "join" && isMovementCurrentEligible(movement))
    .sort((left, right) =>
      new Date(right.effective_date || 0).getTime() - new Date(left.effective_date || 0).getTime() ||
      new Date(right.created_at || 0).getTime() - new Date(left.created_at || 0).getTime()
    )[0];
  return latest?.new_values as Record<string, MovementCellValue> | undefined;
}

export function contractMovementRecords(movements: EmployeeMovement[] | null | undefined): Array<Record<string, MovementCellValue>> {
  return orderedMovements(movements)
    .filter(movement => movement.title?.trim().toLowerCase() !== "join")
    .map(movement => {
      const values = movement.new_values || {};
      const hasEndDate = hasOwn(values, "contract_end_date") || hasOwn(values, "fdc_end_date");
      return {
        contract_type: present(values.contract_type),
        contract_effective_date: present(values.contract_effective_date, values.contract_start_date, movement.effective_date),
        contract_end_date: hasEndDate ? values.contract_end_date ?? values.fdc_end_date ?? "Ongoing" : "",
        contract_rate: present(values.contract_rate, values.basic_salary, values.salary, values.new_salary),
        contract_rate_after: present(values.contract_rate_after, values.salary_after_contract, values.salary_after_probation),
        contract_remark: present(values.contract_remark, movement.remarks),
      };
    });
}
