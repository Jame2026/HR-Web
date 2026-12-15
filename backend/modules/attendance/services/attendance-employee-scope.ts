import type { ModuleAccess } from '../../../services/module-access-policy.js';
export function employeeScopeFilter(access: ModuleAccess, branchId?: string): Record<string, unknown> | null {
  if (access.global) return branchId ? { branch_id: branchId } : {};
  if (access.hasModule) return access.branchId ? { branch_id: access.branchId } : {};
  if (access.employeeId) return { id: access.employeeId };
  return null;
}
