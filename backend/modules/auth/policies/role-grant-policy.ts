
export interface GrantRole {
  id?: number | bigint;
  name?: string | null;
  branch_id: string | null;
  is_admin: boolean | null;
  allowed_modules: string[];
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
  const targetIsAdmin = Boolean(target.is_admin) || target.allowed_modules.includes('*');
  return !targetIsAdmin && target.branch_id === caller.branch_id;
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
