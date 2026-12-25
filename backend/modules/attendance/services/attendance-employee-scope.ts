import type { ModuleAccess } from '../../../services/module-access-policy.js';
export function employeeScopeFilter(access: ModuleAccess, branchId?: string, teamOnly = false): Record<string, unknown> | null {
  if (access.global) return branchId ? { branch_id: branchId } : {};
  if (access.hasModule && access.employeeId && teamOnly) {
    return { OR: [{ id: access.employeeId }, { reports_to: access.employeeId }, { head_of_department_id: access.employeeId }] };
  }
  if (access.hasModule) return access.branchId ? { branch_id: access.branchId } : {};
  if (access.employeeId) return { id: access.employeeId };
  return null;
}
