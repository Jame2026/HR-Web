import type { EmployeeMovement } from "../../types";
import type { ParsedMovementRow } from "./importChangeStatusParser";
import { currentMovementId, isMovementCurrentEligible } from "@/features/employees-hr/employees/components/overview/movements/movementDisplayUtils";

const movementTime = (value: string): number => {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

export function currentImportRowNumbers(
  rows: ParsedMovementRow[],
  existingMovements: EmployeeMovement[],
  now = new Date(),
): Set<number> {
  const candidatesByEmployee = new Map<string, ParsedMovementRow[]>();
  for (const row of rows) {
    if (!row.matchedEmployee || !isMovementCurrentEligible({
      effective_date: row.effectiveDate,
      application_status: "applied",
    }, now)) continue;
    const candidates = candidatesByEmployee.get(row.matchedEmployee.id) ?? [];
    candidates.push(row);
    candidatesByEmployee.set(row.matchedEmployee.id, candidates);
  }

  const currentRows = new Set<number>();
  for (const [employeeId, candidates] of candidatesByEmployee) {
    const ordered = [...candidates].sort(
      (a, b) => movementTime(a.effectiveDate) - movementTime(b.effectiveDate) || a.rowNumber - b.rowNumber
    );
    const candidate = ordered.at(-1);
    if (!candidate) continue;
    const history = existingMovements.filter(
      (movement) => movement.employee_id === employeeId || movement.employees?.id === employeeId
    );
    const currentId = currentMovementId(history, now);
    const current = history.find((movement) => movement.id === currentId);
    if (current && movementTime(current.effective_date) > movementTime(candidate.effectiveDate)) continue;
    currentRows.add(candidate.rowNumber);
  }
  return currentRows;
}
