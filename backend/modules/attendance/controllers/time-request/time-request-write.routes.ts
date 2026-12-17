import { canFileForEmployee } from '../../../../services/request-access-policy.js';
import type { Router } from 'express';
import { z } from 'zod';
import { findRequestApproval, prepareRequestApproval, startRequestApproval } from '../../../approval-flows/approval-flow.service.js';
import { syncTimeRequestAttendance } from '../../services/time-request-attendance.js';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, getRequestAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { approvalApproverNames, audit, canViewApproval, getRequest, idParams, include, requestInput, serialize, time } from './time-request-shared.js';

const attachmentInput = z.object({
  attachment_url: z.url().max(4000).refine(value => /^https?:\/\//i.test(value)),
  attachment_name: z.string().trim().min(1).max(1000),
}).strict();

export function registerTimeRequestWriteRoutes(router: Router) {
  router.post('/', async (req, res, next) => {
    try {
      const input = requestInput.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid time-request data');
      const access = await getRequestAccess(req, 'attendance');
      if (!access.hasModule && input.data.employee_id !== access.employeeId) throw new ForbiddenError('You do not have permission to create time requests');
      const { auto_approve: autoApprove, ...fields } = input.data;
      if (autoApprove && !access.isSuperAdmin) throw new ForbiddenError('Only global administrators can automatically approve time requests');
      const employee = await prisma.employees.findFirst({
        where: { id: fields.employee_id, deleted_at: null },
        select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true },
      });
      if (!employee) throw new NotFoundError('Employee not found');
      if (!canFileForEmployee(access, employee)) throw new ForbiddenError('You cannot file a time request for this employee');
      const { request, approvalId } = await prisma.$transaction(async tx => {
        const prepared = autoApprove ? null : await prepareRequestApproval(tx, {
          module: 'time_request', employeeId: fields.employee_id, branchId: employee.branch_id, creator: req.user!.id,
        });
        const approverId = fields.approver_id || employee.reports_to;
        if (!autoApprove && !prepared && (!approverId || approverId === fields.employee_id)) {
          throw new ValidationError('No supervisor or approver found for this employee');
        }
        const created = await tx.time_requests.create({ data: {
          ...fields, approver_id: autoApprove || prepared ? null : approverId,
          branch_id: employee.branch_id, date: new Date(`${fields.date}T00:00:00.000Z`),
          requested_time_in: time(fields.requested_time_in), requested_time_out: time(fields.requested_time_out),
          created_by: req.user!.id, status: autoApprove ? 'record' : 'pending',
          ...(autoApprove ? { approved_by: access.employeeId, approved_at: new Date() } : {}),
        }, include });
        if (autoApprove) await syncTimeRequestAttendance(tx, created, req.user?.email || 'Administrator');
        const approval = prepared ? await startRequestApproval(tx, prepared, created.id, {
          title: `Time adjustment for ${fields.date}`,
          fields: [{ label: 'Clock In', value: fields.requested_time_in || 'N/A' }, { label: 'Clock Out', value: fields.requested_time_out || 'N/A' }, { label: 'Reason', value: fields.reason }],
          ...(fields.attachment_url && { attachments: [{ name: fields.attachment_name || 'Attachment', url: fields.attachment_url }] }),
        }) : null;
        return { request: created, approvalId: approval?.id ?? null };
      });
      await audit(req, 'created', request, `${autoApprove ? 'Created, automatically approved and synced' : 'Created'} Time Request for employee on ${input.data.date} (${input.data.request_type})`);
      return res.status(201).json({ success: true, data: { ...serialize(request), approval_instance_id: approvalId, can_view_approval: Boolean(approvalId) } });
    } catch (error) { next(error); }
  });

  router.post('/:id/attachment', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params);
      const body = attachmentInput.safeParse(req.body);
      if (!parsed.success || !body.success) throw new ValidationError('Invalid attachment data');
      const request = await getRequest(parsed.data.id);
      const access = await getRequestAccess(req, 'attendance');
      assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id });
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.time_requests.updateMany({ where: { id: request.id, deleted_at: null }, data: { ...body.data, updated_at: new Date() } });
        if (!saved.count) throw new ConflictError('Time request was deleted');
        return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      });
      await audit(req, 'updated', updated, 'Updated Time Request attachment');
      const flow = await findRequestApproval(prisma, 'time_request', updated.id);
      return res.json({ success: true, data: {
        ...serialize(updated), approval_instance_id: flow?.id ?? null, can_view_approval: canViewApproval(flow, req.user!.id, access),
        approval_approver_names: flow ? approvalApproverNames(flow) : [],
      } });
    } catch (error) { next(error); }
  });
}
