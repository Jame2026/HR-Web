
export interface ModuleRole {
  branch_id: string | null;
  is_admin: boolean;
  allowed_modules: string[];
  category?: string | null;
  name?: string | null;
  payroll_view_all_employees?: boolean | null;
}

export const SELF_SERVICE_MODULES = new Set(['working-outside', 'training', 'attendance', 'overtime', 'time-requests', 'payroll', 'missions', 'announcements', 'notifications', 'self-service', 'change-statuses']);
export const ROLE_CATEGORIES = new Set(['super_admin', 'admin', 'chairperson', 'line_manager', 'employee']);

export function isEmployeeCategoryRole(role: Pick<ModuleRole, 'category' | 'name' | 'is_admin'> | null | undefined): boolean {
  if (!role || role.is_admin) return false;
  const category = (role.category || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (ROLE_CATEGORIES.has(category)) return category === 'employee';
  const name = role.name || '';
  return /employee|staff/i.test(name) && !/admin|manager/i.test(name);
}

/** The payroll module alone shows only one's own pay; other people's needs the switch or full access. */
function canSeeOthersPay(role: ModuleRole | null | undefined): boolean {
  return Boolean(role && (role.is_admin || role.allowed_modules.includes('*') || role.payroll_view_all_employees));
}

export interface ModuleAccess {
  global: boolean;
  isSuperAdmin?: boolean;
  hasModule: boolean;
  branchId: string | null;
  employeeId: string | null;
}

export function resolveModuleAccess(role: ModuleRole | null | undefined, module: string, user: { employeeId?: string | null; branchId?: string | null }): ModuleAccess {
  const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
  const category = role?.category?.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const isSuperAdmin = Boolean(role?.is_admin || role?.name === 'Super Admin' || category === 'super_admin');
  const allowed = role?.allowed_modules || [];
  const grantsModule = (key: string) => allowed.includes(key) || allowed.some((entry) => entry.startsWith(`${key}:`));
  const branchId = global ? null : role?.branch_id || user.branchId || null;
  // Only a global role may act without a company; anyone else would see every company.
  const hasModule = global || Boolean(branchId && role && (
    role.is_admin ||
    allowed.includes('*') ||
    grantsModule(module) ||
    (module === 'terminal' && allowed.some((m) => m === 'terminal' || m.startsWith('terminal-'))) ||
    (module.startsWith('terminal-') && grantsModule('terminal'))
  )) && !(!global && SELF_SERVICE_MODULES.has(module) && isEmployeeCategoryRole(role))
    && !(!global && module === 'payroll' && !canSeeOthersPay(role));
  return {
    global,
    ...(isSuperAdmin ? { isSuperAdmin } : {}),
    hasModule,
    branchId,
    employeeId: user.employeeId || null,
  };
}

export function isGlobalSuperAdmin(access: Pick<ModuleAccess, 'global' | 'isSuperAdmin'>): boolean {
  return access.global && access.isSuperAdmin === true;
}

export function canAccessRecord(access: ModuleAccess, target: { employeeId?: string | null; branchId?: string | null }, opts: { allowOwn?: boolean } = {}): boolean {
  if (access.global) return true;
  if (opts.allowOwn !== false && access.employeeId && target.employeeId === access.employeeId) return true;
  if (!access.hasModule) return false;
  return Boolean(access.branchId && target.branchId === access.branchId);
}
