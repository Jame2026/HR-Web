import { routeParam } from '../../../utils/route-param.js';
import { canReadRequests } from '../../approval-flows/services/request-access.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { LeaveService, leaveService } from '../services/leave.service.js';
import { cacheService } from '../../../services/cache.service.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../../../utils/http-error.js';
import { prisma } from '../../../config/database.js';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { recordLeaveDecision } from '../services/leave-decision-transaction.js';
import { loadLeaveDecisionTrail } from '../services/leave-decision-trail.service.js';
import { recordLeaveDecisionSideEffects } from '../services/leave-decision-notifier.js';
import { resolveLeavePolicy } from '../policies/leave-policy-resolver.js';
import { evaluateApprovalStages, type ApprovalPolicyStep } from '../policies/leave-approval-policy.js';
import { isGlobalSuperAdmin } from '../../../services/module-access-policy.js';
import { leaveRequestMutationService } from '../services/leave-request-mutation.service.js';
import { leaveScope } from '../policies/leave-scope.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { hasLeaveFlowApproval, leaveIdsReviewedBy } from '../services/leave-flow-approval.js';
import { isLeaveFlowParticipant, loadLeaveFlowTrail } from '../services/leave-flow-trail.js';
import { loadLeaveExportApprovals } from '../services/leave-export-approval.service.js';

const FLOW_MANAGED_MESSAGE = 'This leave request follows an Administrator approval flow. Open View Approval Flow to approve or reject it.';

async function canViewPendingDecision(leaveId: string, actorId: string, days: number) {
  try {
    const snapshots = await prisma.$queryRaw<Array<{ policy_snapshot: unknown }>>`
      SELECT policy_snapshot FROM public.leave_decision_policies WHERE leave_request_id = ${leaveId}::uuid`;
    const candidate = (snapshots.length ? snapshots[0].policy_snapshot : await resolveLeavePolicy(prisma, leaveId)) as { steps: Array<ApprovalPolicyStep & { participants?: string[] }> };
    const events = await prisma.$queryRaw<Array<{ step_id: string; actor_employee_id: string }>>`
      SELECT step_id, actor_employee_id FROM public.leave_decision_events
      WHERE leave_request_id = ${leaveId}::uuid AND action IN ('endorse', 'approve')`;
    const current = evaluateApprovalStages(candidate.steps, events.map((event) => ({ stepId: event.step_id, employeeId: event.actor_employee_id })), actorId,
      (step) => candidate.steps.find((entry) => entry.id === step.id)?.participants || null, days);
    return current.state === 'pending' && current.eligibleStepIds.length > 0;
  } catch {
    // Policy lookup failures must not grant out-of-scope visibility.
    return false;
  }
}

export class LeaveController extends BaseController {
  constructor(private readonly service: LeaveService = leaveService) {
    super();
  }

  apply = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const employeeId = req.user.employeeId;
      if (!employeeId) throw new ForbiddenError('An employee account is required to apply for leave');

      const result = await this.service.applyLeave(employeeId, req.body, req.user.id);
      cacheService.invalidatePrefix('leaves:');
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.created(res, result, 'Leave request submitted successfully');
    } catch (err) {
      next(err);
    }
  };

  approve = (_req: Request, _res: Response, next: NextFunction) => {
    next(new AppError('Leave approval is unavailable until approval stages are enforced on the server', 503));
  };

  decision = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.employeeId) throw new ForbiddenError('An employee account is required');
      const leaveId = routeParam(req.params.id);
      if (!z.uuid().safeParse(leaveId).success) throw new ValidationError('Invalid leave request ID');
      if (await hasLeaveFlowApproval(prisma, leaveId)) throw new ConflictError(FLOW_MANAGED_MESSAGE);
      const key = req.get('Idempotency-Key');
      if (!key || !z.uuid().safeParse(key).success) throw new ValidationError('A UUID Idempotency-Key header is required');
      const asAdministrator = req.body.stepId === 'administrator';
      if (asAdministrator && !isGlobalSuperAdmin(await getModuleAccess(req, 'leave'))) throw new ForbiddenError('Only a Super Admin can decide this leave request');
      const result = asAdministrator ? await leaveRequestMutationService.decideAsAdministrator(
        leaveId, req.body.action === 'reject' ? 'reject' : 'approve', req.user.employeeId, req.body.note ?? '',
      ) : await recordLeaveDecision(prisma, {
        leaveId, actorEmployeeId: req.user.employeeId, idempotencyKey: key,
        stepId: req.body.stepId, action: req.body.action, note: req.body.note ?? '',
      }, resolveLeavePolicy);
      if (!result.replayed) {
        const actorEmployeeId = req.user.employeeId;
        const note = req.body.note ?? '';
        recordLeaveDecisionSideEffects({
          leaveId, action: result.action as 'endorse' | 'approve' | 'reject',
          actorEmployeeId, note,
        }).catch(() => {});
      }
      cacheService.invalidatePrefix('leaves:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, result);
    } catch (err) { next(err); }
  };

  decisionState = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.employeeId) throw new ForbiddenError('An employee account is required');
      const actorId = req.user.employeeId;
      const leaveId = routeParam(req.params.id);
      if (!z.uuid().safeParse(leaveId).success) throw new ValidationError('Invalid leave request ID');
      res.set('Cache-Control', 'private, no-store');
      const [leave, { global, branchId, branchAccess }] = await Promise.all([
        prisma.leave_requests.findFirst({
          where: { id: leaveId, deleted_at: null },
          select: {
            id: true, employee_id: true, status: true, days: true, reason: true,
            employees: { select: { branch_id: true, reports_to: true, line_manager: true, head_of_department_id: true } },
          },
        }),
        leaveScope(req),
      ]);
      if (!leave) throw new NotFoundError('Leave request not found');
      let visible = Boolean(global
        || (branchAccess && branchId && leave.employees.branch_id === branchId)
        || leave.employee_id === actorId
        || leave.employees.reports_to === actorId
        || leave.employees.line_manager === actorId
        || leave.employees.head_of_department_id === actorId);
      // Explicit and role-based approvers may not have branch-wide leave visibility.
      // Only grant access if the current server-resolved stage authorizes them.
      if (!visible && leave.status.toLowerCase() === 'pending') {
        visible = await canViewPendingDecision(leave.id, actorId, leave.days);
      }
      if (!visible) throw new ForbiddenError();

      if (leave.status.toLowerCase() !== 'pending') {
        return this.ok(res, { status: leave.status, evaluation: { state: 'complete' } });
      }
      if (await hasLeaveFlowApproval(prisma, leave.id)) {
        return this.ok(res, { status: leave.status, evaluation: { state: 'invalid', reason: FLOW_MANAGED_MESSAGE } });
      }

      const [stored, events] = await Promise.all([
        prisma.$queryRaw<Array<{ policy_snapshot: unknown }>>`
          SELECT policy_snapshot FROM public.leave_decision_policies WHERE leave_request_id = ${leave.id}::uuid`,
        prisma.$queryRaw<Array<{ step_id: string; actor_employee_id: string }>>`
          SELECT step_id, actor_employee_id FROM public.leave_decision_events
          WHERE leave_request_id = ${leave.id}::uuid AND action IN ('endorse', 'approve')`,
      ]);
      if (!stored.length && /\[Stage:\s*(?:BU Admin|Manager|Step 1|Supervisor) Endorsed/i.test(leave.reason || '')) {
        return this.ok(res, { status: leave.status, evaluation: { state: 'legacy' } });
      }
      const snapshot = (stored.length ? stored[0].policy_snapshot : await resolveLeavePolicy(prisma, leave.id)) as { steps: Array<ApprovalPolicyStep & { participants?: string[] }> };
      const evaluation = evaluateApprovalStages(
        snapshot.steps,
        events.map((event) => ({ stepId: event.step_id, employeeId: event.actor_employee_id })),
        actorId,
        (step) => snapshot.steps.find((entry) => entry.id === step.id)?.participants || null,
        leave.days,
      );
      return this.ok(res, { status: leave.status, evaluation });
    } catch (err) { next(err); }
  };

  decisionTrail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const leaveId = routeParam(req.params.id);
      if (!z.uuid().safeParse(leaveId).success) throw new ValidationError('Invalid leave request ID');
      res.set('Cache-Control', 'private, no-store');
      const [leave, { global, branchId, branchAccess }] = await Promise.all([
        prisma.leave_requests.findFirst({
          where: { id: leaveId, deleted_at: null },
          select: {
            id: true, employee_id: true, status: true, days: true, reason: true,
            employees: { select: { branch_id: true, reports_to: true, line_manager: true, head_of_department_id: true } },
          },
        }),
        leaveScope(req),
      ]);
      if (!leave) throw new NotFoundError('Leave request not found');
      const actorId = req.user?.employeeId;
      let visible = Boolean(global
        || (branchAccess && branchId && leave.employees.branch_id === branchId)
        || leave.employee_id === actorId
        || (actorId && leave.employees.reports_to === actorId)
        || (actorId && leave.employees.line_manager === actorId)
        || (actorId && leave.employees.head_of_department_id === actorId));
      if (!visible) visible = await canReadRequests(prisma, 'leave', actorId);
      if (!visible && req.user?.id) visible = await isLeaveFlowParticipant(prisma, leave.id, req.user.id);
      if (!visible && actorId && leave.status.toLowerCase() === 'pending') {
        visible = await canViewPendingDecision(leave.id, actorId, leave.days);
      }
      if (!visible) throw new ForbiddenError();

      const flowTrail = await loadLeaveFlowTrail(prisma, leave.id);
      return this.ok(res, flowTrail ?? await loadLeaveDecisionTrail(prisma, leave, resolveLeavePolicy));
    } catch (err) { next(err); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { employee, global, branchId, branchAccess } = await leaveScope(req);
      const query = z.object({
        branchId: z.uuid().optional(), employeeId: z.string().max(18499).optional(),
        includeDeleted: z.enum(['true', 'false']).optional(),
        includeReviewing: z.enum(['true', 'false']).optional(),
      }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid leave list filters', z.flattenError(query.error));
      const requestedBranch = query.data.branchId;
      const requestedEmployees = query.data.employeeId;
      const includeDeleted = query.data.includeDeleted === 'true';
      if (includeDeleted && !global && !branchAccess) throw new ForbiddenError('Branch leave management access is required to view deleted leave records');
      const access = await getModuleAccess(req, 'leave');
      const viewer = { userId: req.user!.id, employeeId: req.user?.employeeId ?? null, isSuperAdmin: Boolean(access.isSuperAdmin), decidesAll: isGlobalSuperAdmin(access) };
      res.set('Cache-Control', 'private, no-store');
      const extended = !includeDeleted && await canReadRequests(prisma, 'leave', employee?.id);
      if (global || extended) {
        return this.ok(res, await this.service.listLeaves(requestedBranch, requestedEmployees, includeDeleted, { ...viewer, canReadRequests: extended }));
      }
      if (branchAccess && branchId) {
        if (requestedBranch && requestedBranch !== branchId) throw new ForbiddenError('You cannot access leave requests for this branch');
        return this.ok(res, await this.service.listLeaves(branchId, requestedEmployees, includeDeleted, viewer));
      }
      const ownId = employee?.id;
      if (!ownId) return this.ok(res, []);
      const reports = await prisma.employees.findMany({
        where: { deleted_at: null, OR: [{ reports_to: ownId }, { line_manager: ownId }, { head_of_department_id: ownId }] },
        select: { id: true },
      });
      const allowed = [ownId, ...reports.map((report) => report.id)];
      const requested = requestedEmployees?.split(',').map((id) => id.trim()).filter(Boolean);
      const ids = requested ? allowed.filter((id) => requested.includes(id)) : allowed;
      if (!ids.length) return this.ok(res, []);
      const reviewing = !requested || query.data.includeReviewing === 'true' ? await leaveIdsReviewedBy(prisma, viewer.userId) : [];
      return this.ok(res, await this.service.listLeaves(undefined, ids.join(','), false, viewer, reviewing));
    }
    catch (err) { next(err); }
  };

  exportTrails = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const body = z.object({ ids: z.array(z.uuid()).min(1).max(500) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Provide between 1 and 500 valid leave request IDs');
      const { employee, global, branchId, branchAccess } = await leaveScope(req);
      const extended = await canReadRequests(prisma, 'leave', employee?.id);
      let visibleIds: string[];
      if (global || extended) {
        visibleIds = body.data.ids;
      } else if (branchAccess && branchId) {
        const rows = await prisma.leave_requests.findMany({
          where: { id: { in: body.data.ids }, deleted_at: null, employees: { branch_id: branchId } },
          select: { id: true },
        });
        visibleIds = rows.map((row) => row.id);
      } else if (employee?.id) {
        const [reports, reviewing] = await Promise.all([
          prisma.employees.findMany({
            where: { deleted_at: null, OR: [{ reports_to: employee.id }, { line_manager: employee.id }, { head_of_department_id: employee.id }] },
            select: { id: true },
          }),
          leaveIdsReviewedBy(prisma, req.user.id),
        ]);
        const allowedEmployees = [employee.id, ...reports.map((report) => report.id)];
        const rows = await prisma.leave_requests.findMany({
          where: {
            id: { in: body.data.ids },
            deleted_at: null,
            OR: [{ employee_id: { in: allowedEmployees } }, ...(reviewing.length ? [{ id: { in: reviewing } }] : [])],
          },
          select: { id: true },
        });
        visibleIds = rows.map((row) => row.id);
      } else {
        visibleIds = [];
      }
      res.set('Cache-Control', 'private, no-store');
      return this.ok(res, await loadLeaveExportApprovals(prisma, visibleIds));
    } catch (err) {
      next(err);
    }
  };

  team = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { employee, global, branchId, branchAccess } = await leaveScope(req);
      const requestedBranch = typeof req.query.branchId === 'string' ? req.query.branchId : '';
      if (requestedBranch && !z.uuid().safeParse(requestedBranch).success) throw new ValidationError('Invalid branch ID');
      let scope: Prisma.employeesWhereInput;
      if (global) {
        scope = requestedBranch ? { branch_id: requestedBranch } : {};
      } else if (branchAccess && branchId) {
        scope = { branch_id: branchId };
      } else if (employee) {
        scope = { OR: [{ id: employee.id }, { reports_to: employee.id }, { line_manager: employee.id }, { head_of_department_id: employee.id }] };
      } else {
        scope = { id: '00000000-0000-0000-0000-000000000000' };
      }
      const select = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, gender: true, role: true, position: true, department: true, division: true, site: true, bu_full_name: true, code_bu: true, join_date: true, start_date: true, employment_type: true, contract_type: true, employee_level: true, hiring_status: true, al_confirmed_at: true, status: true, nationality: true, annual_leave_days: true, avatar_url: true, branch_id: true, email: true, reports_to: true, line_manager: true, head_of_department: true, head_of_department_id: true, leave_approval_condition: true, employee_code: true, biometric_user_id: true, branches: { select: { id: true, name: true } } } as const;
      const [employees, manager] = await Promise.all([
        prisma.employees.findMany({ where: { deleted_at: null, ...scope }, select, orderBy: { first_name: 'asc' }, take: 1000 }),
        employee?.reports_to ? prisma.employees.findFirst({ where: { id: employee.reports_to, deleted_at: null }, select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true } }) : null,
      ]);
      const exits = await prisma.employee_exits.groupBy({
        by: ['employee_id'],
        where: { employee_id: { in: employees.map((row) => row.id) }, NOT: { status: { equals: 'cancelled', mode: 'insensitive' } } },
        _max: { last_working_day: true },
      });
      const lastWorkingDays = new Map(exits.map((row) => [row.employee_id, row._max.last_working_day]));
      res.set('Cache-Control', 'private, no-store');
      return this.ok(res, {
        employees: employees.map((row) => ({ ...row, last_working_day: lastWorkingDays.get(row.id) ?? null })),
        manager,
      });
    } catch (err) { next(err); }
  };
}

export const leaveController = new LeaveController();
