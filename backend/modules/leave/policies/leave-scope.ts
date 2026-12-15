import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { UnauthorizedError } from '../../../utils/http-error.js';

export type LeaveScope = Awaited<ReturnType<typeof leaveScope>>;
export type LeaveTarget = { employeeId: string; branchId: string | null; reportsTo: string | null; lineManager: string | null };

export async function leaveScope(req: Request) {
  if (!req.user?.id) throw new UnauthorizedError();
  const [assignment, setting, employee] = await Promise.all([
    prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, include: { app_roles: true }, orderBy: { updated_at: 'desc' } }),
    prisma.system_settings.findUnique({ where: { key: 'leave_hr_reviewer_ids' }, select: { value: true } }),
    req.user.employeeId ? prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { id: true, employee_code: true, reports_to: true } }) : null,
  ]);
  let reviewers: unknown = [];
  try { reviewers = JSON.parse(setting?.value || '[]'); } catch { reviewers = (setting?.value || '').split(',').map((id) => id.trim()); }
  const reviewer = Array.isArray(reviewers) && Boolean(employee && reviewers.some((id) => id === employee.id || id === employee.employee_code));
  const role = assignment?.app_roles;
  const global = reviewer || Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*') || role.leave_view_all_employees));
  const branchId = role?.branch_id || req.user.branchId;
  const branchAccess = Boolean(role?.is_admin || role?.leave_view_own_branch);
  return { employee, global, branchId, branchAccess, role };
}

export function isOwnLeave(scope: LeaveScope, employeeId: string) {
  return scope.employee?.id === employeeId;
}

export function canActForEmployee(scope: LeaveScope, target: LeaveTarget) {
  if (scope.global) return true;
  if (scope.branchAccess && scope.branchId && target.branchId === scope.branchId) return true;
  const self = scope.employee?.id;
  return Boolean(self && (target.reportsTo === self || target.lineManager === self));
}

export function leaveEmployeeScopeWhere(scope: LeaveScope): Prisma.employeesWhereInput {
  if (scope.global) return {};
  if (scope.branchAccess && scope.branchId) return { branch_id: scope.branchId };
  if (scope.employee) return { OR: [{ id: scope.employee.id }, { reports_to: scope.employee.id }, { line_manager: scope.employee.id }] };
  return { id: '00000000-0000-0000-0000-000000000000' };
}
