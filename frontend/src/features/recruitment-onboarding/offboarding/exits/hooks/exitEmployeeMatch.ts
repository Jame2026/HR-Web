import type { ExitEmployee } from "../types";
import { matchLeaveEmployee } from "@/features/leave-holidays/leave/components/form/leaveEmployeeMatch";
import { compareBiometricIds } from "@/lib/biometricUtils";

/**
 * Exit uses the Leave request form's employee matching verbatim, so the same query returns the
 * same employees on both pickers. ExitEmployee and the Leave Employee share the fields the matcher
 * reads, so the cast only bridges the nominal type difference.
 */
export function matchExitEmployee(emp: ExitEmployee, query: string): boolean {
  return matchLeaveEmployee(emp as Parameters<typeof matchLeaveEmployee>[0], query);
}

/** Leave lists employees by BU PIN, then by name; Exit keeps the same order. */
export function compareExitEmployees(left: ExitEmployee, right: ExitEmployee): number {
  const byPin = compareBiometricIds(left.biometric_user_id, right.biometric_user_id);
  if (byPin !== 0) return byPin;
  return `${left.last_name} ${left.first_name}`.localeCompare(`${right.last_name} ${right.first_name}`);
}
