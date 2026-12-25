import { routeParam } from '../../utils/route-param.js';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../../utils/http-error.js';
import { canAccessAttendance } from '../../modules/attendance/policies/attendance-access-policy.js';

export async function getAttendanceScope(req: Request) {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true, attendance_view_own_branch: true, attendance_view_all_employees: true } } },
    orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  return {
    employeeId: req.user.employeeId,
    branchId: role?.branch_id || req.user.branchId,
    global: Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*') || role.attendance_view_all_employees)),
    branchView: Boolean(role && (role.is_admin || role.attendance_view_own_branch)),
  };
}

export async function authorizeAttendanceEmployee(req: Request, employeeId: string, write: boolean): Promise<void> {
  if (!req.user?.id) throw new UnauthorizedError();
  if (!z.uuid().safeParse(employeeId).success) throw new ValidationError('Invalid employee ID');
  const [target, assignment] = await Promise.all([
    prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, line_manager: true, head_of_department_id: true } }),
    prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true, attendance_view_own_branch: true, attendance_view_all_employees: true } } },
      orderBy: { updated_at: 'desc' },
    }),
  ]);
  if (!target) throw new NotFoundError('Employee not found');
  const role = assignment?.app_roles;
  const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
  const branchId = role?.branch_id || req.user.branchId;
  const sameBranch = Boolean(branchId && target.branch_id === branchId);
  const branchAdmin = Boolean(role?.is_admin && sameBranch);
  const own = req.user.employeeId === target.id;
  const directReport = Boolean(req.user.employeeId && [target.reports_to, target.line_manager, target.head_of_department_id].includes(req.user.employeeId));
  const allowed = canAccessAttendance({ write, global, branchAdmin, own, directReport,
    branchView: Boolean(role?.attendance_view_own_branch && sameBranch), globalView: Boolean(role?.attendance_view_all_employees && !role.branch_id) });
  if (!allowed) throw new ForbiddenError('Attendance access is not permitted for this employee');
}

export function attendanceRecordAccess(source: 'body' | 'record'): RequestHandler {
  return async (req, _res, next) => {
    try {
      let employeeId = typeof req.body?.employee_id === 'string' ? req.body.employee_id : '';
      if (source === 'record') {
        if (!z.uuid().safeParse(routeParam(req.params.id)).success) throw new ValidationError('Invalid attendance record ID');
        const record = await prisma.attendance_records.findFirst({ where: { id: routeParam(req.params.id), deleted_at: null }, select: { employee_id: true } });
        if (!record) throw new NotFoundError('Attendance record not found');
        employeeId = record.employee_id;
      }
      await authorizeAttendanceEmployee(req, employeeId, true);
      next();
    } catch (error) { next(error); }
  };
}
