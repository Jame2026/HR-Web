import { resolveModuleAccess, type ModuleAccess, type ModuleRole } from './module-access-policy.js';

export type RequestModule = 'missions' | 'attendance' | 'time-requests' | 'admin' | 'it-management' | 'employees';

export interface RequestAccess extends ModuleAccess {
  isSuperAdmin: boolean;
  branchAdmin: boolean;
}

export function resolveRequestAccess(
  role: ModuleRole | null | undefined, module: RequestModule,
  user: { employeeId?: string | null; branchId?: string | null },
): RequestAccess {
  const access = resolveModuleAccess(role, module, user);
  const isSuperAdmin = role?.is_admin === true && role.branch_id === null;
  const branchId = role?.branch_id ?? user.branchId ?? null;
  return {
    ...access,
    global: isSuperAdmin,
    isSuperAdmin,
    branchAdmin: Boolean(branchId && (role?.is_admin || role?.category?.trim().toLowerCase() === 'admin')),
    branchId: isSuperAdmin ? null : branchId,
    hasModule: isSuperAdmin || (access.hasModule && Boolean(branchId)),
  };
}

type RequestEmployee = {
  id: string;
  branch_id: string | null;
  reports_to: string | null;
  head_of_department_id: string | null;
};

/** Scope for filing on behalf of the primary employee. Review and CC permissions come from the approval instance. */
export function canFileForEmployee(access: RequestAccess, employee: RequestEmployee): boolean {
  if (access.isSuperAdmin || access.employeeId === employee.id) return true;
  if (!access.hasModule || !access.branchId || access.branchId !== employee.branch_id) return false;
  if (access.branchAdmin) return true;
  return Boolean(access.employeeId && (
    employee.reports_to === access.employeeId || employee.head_of_department_id === access.employeeId
  ));
}
