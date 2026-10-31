/**
 * Who may grant, change or remove role assignments. Pure; callers load the roles and employee branches.
 * - Global admins (no branch, is_admin or '*') may grant any role.
 * - Branch admins may grant only non-admin roles bound to their own branch, to people in their own branch,
 *   and may only touch assignments whose current role they could grant themselves.
 * - Nobody may change their own assignment.
 */
export interface GrantRole {
  id?: number | bigint;
  name?: string | null;
  branch_id: string | null;
  is_admin: boolean | null;
  allowed_modules: string[];
}

const isBranchAdminName = (name?: string | null) => !!name && /branch\s*admin|bu\s*.*admin|bu\s*ceo/i.test(name);

export function isGlobalAdmin(role: GrantRole | null | undefined): boolean {
  return Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
}

export function isBranchAdmin(role: GrantRole | null | undefined): boolean {
  return Boolean(role && role.branch_id && (role.is_admin || isBranchAdminName(role.name)));
}

/** Whether `caller` may give someone `target`. */
export function canGrantRole(caller: GrantRole | null | undefined, target: GrantRole | null | undefined): boolean {
  if (!caller || !target) return false;
  if (isGlobalAdmin(caller)) return true;
  if (!isBranchAdmin(caller)) return false;
  const targetIsAdmin = Boolean(target.is_admin) || target.allowed_modules.includes('*');
  return !targetIsAdmin && target.branch_id === caller.branch_id;
}

/** Whether `caller` may change or remove an assignment that currently holds `current` for a person in `personBranchId`. */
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
