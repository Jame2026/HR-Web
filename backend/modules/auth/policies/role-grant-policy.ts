import { isEmployeeCategoryRole, SELF_SERVICE_MODULES } from '../../../services/module-access-policy.js';

/** Sign-off powers. The admin flag does not imply them; the granting role must hold each one. */
const APPROVAL_FLAGS = [
  'leave_approve', 'leave_manager_endorse', 'leave_bu_admin_endorse', 'meeting_rooms_approve',
  'hiring_requests_branch_approve', 'hiring_requests_hr_review', 'hiring_requests_hr_admin_approve', 'hiring_requests_chairman_approve',
  'candidate_approval_ceo_sign', 'candidate_approval_hr_sign', 'candidate_approval_director_sign', 'candidate_approval_chairwoman_sign',
] as const;

/** Data access inside a company, which a company role with the admin flag already has. */
const ACCESS_FLAGS = [
  'self_service_all_employees', 'leave_view_all_employees', 'payroll_view_all_employees', 'attendance_view_all_employees',
  'performance_view_all_employees', 'disciplinary_view_all_employees', 'task_view_all_employees',
  'leave_view_own_branch', 'attendance_view_own_branch', 'performance_view_own_branch', 'disciplinary_view_own_branch', 'task_view_own_branch',
  'employees_manage', 'exit_manage_settings', 'employee_manage_settings', 'disciplinary_manage_settings', 'attendance_notify',
] as const;

type GrantFlag = (typeof APPROVAL_FLAGS)[number] | (typeof ACCESS_FLAGS)[number];

export interface GrantRole extends Partial<Record<GrantFlag, boolean | null>> {
  id?: number | bigint;
  name?: string | null;
  category?: string | null;
  branch_id: string | null;
  is_admin: boolean | null;
  allowed_modules: string[];
}

function holdsModule(caller: GrantRole, entry: string): boolean {
  if (caller.is_admin || caller.allowed_modules.includes('*')) return true;
  const module = entry.split(':')[0];
  return caller.allowed_modules.includes(entry) || caller.allowed_modules.includes(module)
    || (module.startsWith('terminal-') && caller.allowed_modules.includes('terminal'));
}

/** Viewing every employee already covers viewing one's own branch. */
function holdsFlag(caller: GrantRole, flag: GrantFlag): boolean {
  return Boolean(caller[flag] || caller[flag.replace('_view_own_branch', '_view_all_employees') as GrantFlag]);
}

/** True when the target role gives nothing the caller's own role lacks. */
function isWithinCallerPermissions(caller: GrantRole, target: GrantRole): boolean {
  // An employee-category role gets only self-service from these modules (see resolveModuleAccess).
  const selfServiceOnly = isEmployeeCategoryRole({ ...target, is_admin: Boolean(target.is_admin) });
  const modulesHeld = target.allowed_modules.every((entry) =>
    (selfServiceOnly && SELF_SERVICE_MODULES.has(entry)) || holdsModule(caller, entry));
  const approvalsHeld = APPROVAL_FLAGS.every((flag) => !target[flag] || holdsFlag(caller, flag));
  const accessHeld = Boolean(caller.is_admin) || ACCESS_FLAGS.every((flag) => !target[flag] || holdsFlag(caller, flag));
  return modulesHeld && approvalsHeld && accessHeld;
}

export function isBranchAdminName(name?: string | null): boolean {
  if (!name) return false;
  if (/branch\s*admin|bu\s*ceo/i.test(name)) return true;
  const text = name.toLowerCase();
  let state: 'none' | 'whitespace' | 'content' = 'none';
  for (let i = 0; i < text.length; i++) {
    if (state !== 'none' && text.startsWith('admin', i)) return true;
    const char = text[i];
    if (state === 'whitespace' && !/\s/.test(char)) state = 'content';
    if (state === 'content' && /[\r\n\u2028\u2029]/.test(char)) state = 'none';
    if (i > 0 && text[i - 1] === 'b' && char === 'u') state = 'whitespace';
  }
  return false;
}

export function isGlobalAdmin(role: GrantRole | null | undefined): boolean {
  return Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
}

export function isBranchAdmin(role: GrantRole | null | undefined): boolean {
  return Boolean(role?.branch_id && (role.is_admin || isBranchAdminName(role.name)));
}

export function canGrantRole(caller: GrantRole | null | undefined, target: GrantRole | null | undefined): boolean {
  if (!caller || !target) return false;
  if (isGlobalAdmin(caller)) return true;
  if (!isBranchAdmin(caller)) return false;
  const targetIsAdmin = Boolean(target.is_admin) || target.allowed_modules.includes('*')
    || target.category === 'super_admin' || target.name === 'Super Admin';
  return !targetIsAdmin && target.branch_id === caller.branch_id && isWithinCallerPermissions(caller, target);
}

export interface TargetAccount {
  currentRoles: GrantRole[];
  employeeBranchIds: (string | null)[];
  hasSignInAccount: boolean;
}

export function canManageAccount(caller: GrantRole | null | undefined, target: TargetAccount, nextRole?: GrantRole | null): boolean {
  if (isGlobalAdmin(caller)) return true;
  if (!caller || !isBranchAdmin(caller)) return false;
  if (nextRole && !canGrantRole(caller, nextRole)) return false;
  if (!target.currentRoles.every((role) => canGrantRole(caller, role))) return false;
  if (target.employeeBranchIds.length) return target.employeeBranchIds.every((branchId) => branchId === caller.branch_id);
  return target.currentRoles.length > 0 || !target.hasSignInAccount;
}

export function canManageAssignment(
  caller: GrantRole | null | undefined,
  current: GrantRole | null | undefined,
  personBranchId: string | null | undefined,
): boolean {
  if (!caller) return false;
  if (isGlobalAdmin(caller)) return true;
  if (!isBranchAdmin(caller)) return false;
  if (current && !canGrantRole(caller, current)) return false;
  return Boolean(personBranchId && personBranchId === caller.branch_id);
}
