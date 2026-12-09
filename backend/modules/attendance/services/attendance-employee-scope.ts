import type { ModuleAccess } from '../../../services/module-access-policy.js';

/**
 * The tenant rule for "which employees may this caller see in attendance".
 *
 * Shared by the records listing and the leave calendar so a leave highlight can
 * never appear for an employee whose attendance rows are out of scope.
 */
export function employeeScopeFilter(access: ModuleAccess, branchId?: string): Record<string, unknown> | null {
  if (access.global) return branchId ? { branch_id: branchId } : {};
  if (access.branchId) return { branch_id: access.branchId };
  if (access.employeeId) return { id: access.employeeId };
  return null;
}
