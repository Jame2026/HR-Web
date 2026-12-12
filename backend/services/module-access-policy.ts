/**
 * Pure module + branch rule for personal data (decided 2026-10-30).
 * - Global admins (no branch, is_admin or '*') see everything.
 * - Other roles need the module key; a branch-bound role is limited to its branch.
 * - Employees can always reach their own records, with or without the module.
 * - Employee-category roles get own records only in self-service modules (working-outside, training).
 */
export interface ModuleRole {
  branch_id: string | null;
  is_admin: boolean;
  allowed_modules: string[];
  /** Role category (super_admin, admin, chairperson, line_manager, employee); older roles may lack it. */
  category?: string | null;
  name?: string | null;
}

/**
 * Modules whose grant means self-service for an employee-category role: the
 * employee works with their own records only, never the whole branch.
 */
const SELF_SERVICE_MODULES = new Set(['working-outside', 'training']);
const ROLE_CATEGORIES = new Set(['super_admin', 'admin', 'chairperson', 'line_manager', 'employee']);

/** Matches the employee-category check used by IT asset access, including its name fallback. */
export function isEmployeeCategoryRole(role: Pick<ModuleRole, 'category' | 'name' | 'is_admin'> | null | undefined): boolean {
  if (!role || role.is_admin) return false;
  const category = (role.category || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (ROLE_CATEGORIES.has(category)) return category === 'employee';
  const name = role.name || '';
  return /employee|staff/i.test(name) && !/admin|manager/i.test(name);
}

export interface ModuleAccess {
  global: boolean;
  isSuperAdmin?: boolean;
  hasModule: boolean;
  /** Branch the caller is limited to; null means no branch limit (only when global or role has no branch). */
  branchId: string | null;
  employeeId: string | null;
}

export function resolveModuleAccess(role: ModuleRole | null | undefined, module: string, user: { employeeId?: string | null; branchId?: string | null }): ModuleAccess {
  const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
  const category = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const isSuperAdmin = Boolean(role?.is_admin || role?.name === 'Super Admin' || category === 'super_admin');
  const allowed = role?.allowed_modules || [];
  // The permissions matrix stores narrow grants as "module:Action" when only
  // some columns are ticked. Those still grant the module; withholding a single
  // action is enforced by the caller that owns that action, not here.
  const grantsModule = (key: string) => allowed.includes(key) || allowed.some((entry) => entry.startsWith(`${key}:`));
  const hasModule = global || Boolean(role && (
    role.is_admin ||
    allowed.includes('*') ||
    grantsModule(module) ||
    (module === 'terminal' && allowed.some((m) => m === 'terminal' || m.startsWith('terminal-'))) ||
    (module.startsWith('terminal-') && grantsModule('terminal'))
  )) && !(!global && SELF_SERVICE_MODULES.has(module) && isEmployeeCategoryRole(role));
  return {
    global,
    ...(isSuperAdmin ? { isSuperAdmin } : {}),
    hasModule,
    branchId: global ? null : role?.branch_id || user.branchId || null,
    employeeId: user.employeeId || null,
  };
}

/** Whether the caller may read or write a record owned by `target`. */
export function canAccessRecord(access: ModuleAccess, target: { employeeId?: string | null; branchId?: string | null }, opts: { allowOwn?: boolean } = {}): boolean {
  if (access.global) return true;
  if (opts.allowOwn !== false && access.employeeId && target.employeeId === access.employeeId) return true;
  if (!access.hasModule) return false;
  if (!access.branchId) return true;
  return Boolean(target.branchId && target.branchId === access.branchId);
}
