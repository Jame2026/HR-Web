import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { LeaveService, leaveService } from '../services/leave.service.js';
import { cacheService } from '../services/cache.service.js';
import { AppError, UnauthorizedError } from '../utils/http-error.js';
import { prisma } from '../config/database.js';

async function leaveScope(req: Request) {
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
  const branchAccess = Boolean(role && (role.is_admin || role.leave_view_own_branch));
  return { employee, global, branchId, branchAccess, role };
}

export class LeaveController extends BaseController {
  constructor(private service: LeaveService = leaveService) {
    super();
  }

  apply = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = req.user?.employeeId || req.user?.id;
      if (!employeeId) throw new UnauthorizedError();

      const result = await this.service.applyLeave(employeeId, req.body);
      cacheService.invalidatePrefix('leaves:');
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.created(res, result, 'Leave request submitted successfully');
    } catch (err) {
      next(err);
    }
  };

  approve = async (req: Request, res: Response, next: NextFunction) => {
    try {
      throw new AppError('Leave approval is unavailable until approval stages are enforced on the server', 503);
    } catch (err) {
      next(err);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { employee, global, branchId, branchAccess } = await leaveScope(req);
      const requestedBranch = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      const requestedEmployees = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
      if (global) return this.ok(res, await this.service.listLeaves(requestedBranch, requestedEmployees));
      if (branchAccess && branchId) return this.ok(res, await this.service.listLeaves(branchId, requestedEmployees));
      const ownId = employee?.id;
      if (!ownId) return this.ok(res, []);
      const reports = await prisma.employees.findMany({ where: { deleted_at: null, OR: [{ reports_to: ownId }, { line_manager: ownId }] }, select: { id: true } });
      const allowed = [ownId, ...reports.map((report) => report.id)];
      const requested = requestedEmployees?.split(',').map((id) => id.trim()).filter(Boolean);
      const ids = requested ? allowed.filter((id) => requested.includes(id)) : allowed;
      if (!ids.length) return this.ok(res, []);
      return this.ok(res, await this.service.listLeaves(undefined, ids.join(',')));
    }
    catch (err) { next(err); }
  };

  team = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { employee, global, branchId, branchAccess } = await leaveScope(req);
      const requestedBranch = typeof req.query.branchId === 'string' ? req.query.branchId : '';
      const scope = global ? (requestedBranch ? { branch_id: requestedBranch } : {})
        : branchAccess && branchId ? { branch_id: branchId }
        : employee ? { OR: [{ id: employee.id }, { reports_to: employee.id }, { line_manager: employee.id }] }
        : { id: '00000000-0000-0000-0000-000000000000' };
      const select = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, gender: true, role: true, position: true, department: true, division: true, site: true, bu_full_name: true, code_bu: true, join_date: true, start_date: true, employment_type: true, contract_type: true, nationality: true, annual_leave_days: true, avatar_url: true, branch_id: true, email: true, reports_to: true, line_manager: true, employee_code: true, biometric_user_id: true, branches: { select: { id: true, name: true } } } as const;
      const [employees, manager] = await Promise.all([
        prisma.employees.findMany({ where: { deleted_at: null, ...scope }, select, orderBy: { first_name: 'asc' } }),
        employee?.reports_to ? prisma.employees.findFirst({ where: { id: employee.reports_to, deleted_at: null }, select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true } }) : null,
      ]);
      return this.ok(res, { employees, manager });
    } catch (err) { next(err); }
  };
}

export const leaveController = new LeaveController();
