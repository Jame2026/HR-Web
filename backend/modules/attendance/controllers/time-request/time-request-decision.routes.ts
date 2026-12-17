import { canManageTimeRequest } from './time-request-shared.js';
import type { Router } from 'express';
import { z } from 'zod';
import { readApprovalState, getApprovalDecisionRole, findRequestApproval } from '../../../approval-flows/approval-flow.service.js';
import { applyApprovalDecisionToModule } from '../../../approval-flows/approval-module-actions.js';
import { syncTimeRequestAttendance } from '../../services/time-request-attendance.js';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, getRequestAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { audit, decisionRemark, getRequest, idParams, include, isAssignedReviewer, serialize } from './time-request-shared.js';
import { notifyTimeRequestHrReviewers } from './time-request-hr-reviewers.js';

const requiredReason = z.object({ reason: z.string().trim().min(1).max(4000) });

export function registerTimeRequestDecisionRoutes(router: Router) {
  router.post('/:id/approve', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
      const body = decisionRemark.safeParse(req.body ?? {});
      if (!body.success) throw new ValidationError('An approval reason is required (up to 4000 characters).');
      const request = await getRequest(parsed.data.id);
      if (await findRequestApproval(prisma, 'time_request', request.id)) throw new ConflictError('Open the approval flow to review this request');
      const access = await getRequestAccess(req, 'attendance');
      assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
      if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
      if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-approval is not allowed');
      if (!access.global && !access.isSuperAdmin && !isAssignedReviewer(request, access.employeeId)) {
        throw new ForbiddenError('Only the assigned supervisor can approve this request');
      }
      const updated = await prisma.$transaction(async (tx) => {
        const decisionDate = new Date();
        const claimed = await tx.time_requests.updateMany({
          where: { id: request.id, status: 'pending', deleted_at: null },
          data: { status: 'approved', approved_by: access.employeeId, approved_at: decisionDate, updated_at: decisionDate },
        });
        if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
        const current = await tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
        await syncTimeRequestAttendance(tx, current, req.user?.email || 'Administrator');
        return current;
      });
      await audit(req, 'updated', updated, `Approved Time Request and synced attendance. Remark: ${body.data.remark}`);
      await notifyTimeRequestHrReviewers(updated, 'approved', req.user?.id);
      return res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.post('/:id/reject', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params); const body = requiredReason.safeParse(req.body);
      if (!parsed.success || !body.success) throw new ValidationError('Invalid rejection data');
      const request = await getRequest(parsed.data.id);
      if (await findRequestApproval(prisma, 'time_request', request.id)) throw new ConflictError('Open the approval flow to review this request');
      const access = await getRequestAccess(req, 'attendance');
      assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
      if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
      if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-rejection is not allowed');
      if (!access.global && !access.isSuperAdmin && !isAssignedReviewer(request, access.employeeId)) {
        throw new ForbiddenError('Only the assigned supervisor can reject this request');
      }
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.time_requests.updateMany({ where: { id: request.id, status: 'pending', deleted_at: null }, data: { status: 'rejected', rejection_reason: body.data.reason, approved_by: access.employeeId, approved_at: new Date(), updated_at: new Date() } });
        if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
        return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      });
      await audit(req, 'updated', updated, 'Rejected Time Request');
      await notifyTimeRequestHrReviewers(updated, 'rejected', req.user?.id);
      return res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.post('/:id/void', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params);
      const body = decisionRemark.safeParse(req.body ?? {});
      if (!parsed.success) throw new ValidationError('Invalid time request ID');
      if (!body.success) throw new ValidationError('A void reason is required (up to 4000 characters).');
      const request = await getRequest(parsed.data.id);
      if (await findRequestApproval(prisma, 'time_request', request.id)) {
        const actor = { userId: req.user!.id, employeeId: req.user!.employeeId ?? null };
        const updated = await prisma.$transaction(async (tx) => {
          const flow = await findRequestApproval(tx, 'time_request', request.id);
          if (!flow || flow.status !== 'pending') throw new ConflictError('Time request was already decided or deleted');
          const state = readApprovalState(flow);
          if (!getApprovalDecisionRole(flow, state.snapshot, state.stage, actor)) throw new ForbiddenError('Only an approver or CC of this request can void it');
          await applyApprovalDecisionToModule(tx, flow, actor, 'cancel', body.data.remark, req.user?.email || 'Employee', true);
          return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
        });
        await audit(req, 'updated', updated, `Voided Time Request through the approval flow. Remark: ${body.data.remark}`);
        await notifyTimeRequestHrReviewers(updated, 'voided', req.user?.id);
        return res.json({ success: true, data: serialize(updated) });
      }
      const access = await getRequestAccess(req, 'attendance');
      assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
      const isSupervisor = isAssignedReviewer(request, access.employeeId);
      if (!access.isSuperAdmin && (request.employee_id === access.employeeId || (!isSupervisor && !access.global))) {
        throw new ForbiddenError('Only an authorized reviewer can void this request');
      }
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.time_requests.updateMany({
          where: { id: request.id, status: 'pending', deleted_at: null },
          data: { status: 'cancelled', updated_at: new Date() },
        });
        if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
        return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      });
      await audit(req, 'updated', updated, `Voided Time Request. Remark: ${body.data.remark}`);
      await notifyTimeRequestHrReviewers(updated, 'voided', req.user?.id);
      return res.json({ success: true, data: serialize(updated) });
    } catch (error) { next(error); }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
      const body = requiredReason.strict().safeParse(req.body ?? {});
      if (!body.success) throw new ValidationError('A delete reason is required (up to 4000 characters).');
      const request = await getRequest(parsed.data.id);
      const access = await getRequestAccess(req, 'attendance');
      const ownPending = request.employee_id === access.employeeId && request.status === 'pending';
      if (!ownPending && !canManageTimeRequest(access, request.branch_id)) throw new ForbiddenError('Time request deletion denied');
      const reason = body.data.reason;
      await prisma.$transaction(async tx => {
        const deleted = await tx.time_requests.updateMany({
          where: { id: request.id, deleted_at: null, status: request.status },
          data: { deleted_at: new Date(), updated_at: new Date() },
        });
        if (!deleted.count) throw new ConflictError('This time request was already deleted');
        await tx.audit_logs.create({ data: {
          module: 'attendance', action: 'deleted', entity_type: 'time_request', entity_id: request.id,
          actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff', branch_id: request.branch_id,
          description: `Deleted Time Request: ${reason}`,
          metadata: { reason, status: request.status, date: request.date.toISOString().slice(0, 10), employee_id: request.employee_id },
        } });
      });
      return res.json({ success: true, data: { id: request.id } });
    } catch (error) { next(error); }
  });
}
