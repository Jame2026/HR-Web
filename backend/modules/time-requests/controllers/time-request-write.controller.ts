import type { Request, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canFileForEmployee } from '../../../services/request-access-policy.js';
import { requestAttachments } from '../../../shared/request-attachments.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { findRequestApproval, prepareRequestApproval, startRequestApproval } from '../../approval-flows/services/approval-flow.service.js';
import { notifyRequestCc } from '../../approval-flows/services/request-access.js';
import { assertStorageUrl } from '../../documents-storage/services/storage-url-policy.js';
import { syncTimeRequestAttendance } from '../services/time-request-attendance.js';
import { approvalApproverNames, audit, canManageTimeRequest, canViewApproval, getRequest, idParams, include, isTimeRequestWorkLocationAllowed, requestInput, serialize, time, timeRequestAuditData } from '../services/time-request-shared.js';

const attachmentInput = z.object({
  attachment_url: z.string().trim().min(1).max(50000),
  attachment_name: z.string().trim().min(1).max(1000).nullable(),
  previous_url: z.string().max(50000).nullable().optional(),
}).strict();

function validateAttachments(req: Request, fields: { attachment_url?: string | null; attachment_name?: string | null }, current?: string | null) {
  const files = requestAttachments(fields.attachment_url, fields.attachment_name);
  const retained = new Set(requestAttachments(current).map(file => file.url));
  for (const { url } of files) {
    if (!retained.has(url)) assertStorageUrl(req, 'attachment_url', url);
  }
  return files;
}

function resolveDirectApproverRole(autoApprove: boolean, hasFlow: boolean, reportsTo: string | null): 'supervisor' | 'department_head' | null {
  if (autoApprove || hasFlow) return null;
  return reportsTo ? 'supervisor' : 'department_head';
}

function validateDirectApprover(
  approverId: string | null,
  requestedApproverId: string | null | undefined,
  employeeId: string,
) {
  if (requestedApproverId && requestedApproverId !== approverId) {
    throw new ValidationError('The approver must match the employee reporting line');
  }
  if (!approverId || approverId === employeeId) {
    throw new ValidationError('No supervisor or approver found for this employee');
  }
}

async function resolveApproverAndApproval(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  params: {
    autoApprove: boolean;
    employee: { id: string; branch_id: string | null; reports_to: string | null; head_of_department_id: string | null };
    requestedApproverId?: string | null;
    creatorId: string;
  },
) {
  if (params.autoApprove) return { prepared: null, approverId: null };
  const prepared = await prepareRequestApproval(tx, {
    module: 'time_request',
    employeeId: params.employee.id,
    branchId: params.employee.branch_id,
    creator: params.creatorId,
  });
  const approverId = params.employee.reports_to || params.employee.head_of_department_id;
  if (!prepared) validateDirectApprover(approverId, params.requestedApproverId, params.employee.id);
  return { prepared, approverId: prepared ? null : approverId };
}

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
        select: { id: true, branch_id: true, default_work_location_id: true, reports_to: true, head_of_department_id: true },
      });
      if (!employee) throw new NotFoundError('Employee not found');
      if (!canFileForEmployee(access, employee)) throw new ForbiddenError('You cannot file a time request for this employee');
      const attachments = validateAttachments(req, fields);
      const date = new Date(`${fields.date}T00:00:00.000Z`);
      const { request, approvalId, metadata } = await prisma.$transaction(async tx => {
        if (fields.work_location_id && !await isTimeRequestWorkLocationAllowed(tx, employee, fields.work_location_id, date)) {
          throw new ValidationError('Invalid work location for this employee');
        }
        const { prepared, approverId } = await resolveApproverAndApproval(tx, {
          autoApprove,
          employee,
          requestedApproverId: fields.approver_id,
          creatorId: req.user!.id,
        });
        const original = await tx.attendance_records.findFirst({
          where: { employee_id: fields.employee_id, date, deleted_at: null },
          select: { clock_in: true, clock_out: true },
        });
        const created = await tx.time_requests.create({ data: {
          ...fields, approver_id: approverId,
          branch_id: employee.branch_id, date,
          requested_time_in: time(fields.requested_time_in), requested_time_out: time(fields.requested_time_out),
          created_by: req.user!.id, status: autoApprove ? 'record' : 'pending',
          ...(autoApprove ? { approved_by: access.employeeId, approved_at: new Date() } : {}),
        }, include });
        if (autoApprove) await syncTimeRequestAttendance(tx, created, req.user?.email || 'Administrator');
        const approval = prepared ? await startRequestApproval(tx, prepared, created.id, {
          title: `Time adjustment for ${fields.date}`,
          fields: [{ label: 'Clock In', value: fields.requested_time_in || 'N/A' }, { label: 'Clock Out', value: fields.requested_time_out || 'N/A' }, { label: 'Reason', value: fields.reason }],
          ...(attachments.length && { attachments }),
        }) : null;
        const metadata = {
          direct_approver_role: resolveDirectApproverRole(autoApprove, Boolean(prepared), employee.reports_to),
          original_punches: {
            in: original?.clock_in?.toISOString().slice(11, 16) ?? null,
            out: original?.clock_out?.toISOString().slice(11, 16) ?? null,
          },
        };
        const description = `${autoApprove ? 'Created, automatically approved and synced' : 'Created'} Time Request for employee on ${fields.date} (${fields.request_type})`;
        await tx.audit_logs.create({ data: { ...timeRequestAuditData(req, 'created', created, description), metadata } });
        if (!approval) await notifyRequestCc(tx, 'time_request', created.id, created.branch_id, created.status, [req.user!.id]);
        return { request: created, approvalId: approval?.id ?? null, metadata };
      }, { maxWait: 2000, timeout: 5000 });
      return res.status(201).json({ success: true, data: { ...serialize(request), ...metadata, approval_instance_id: approvalId, can_view_approval: Boolean(approvalId) } });
    } catch (error) { next(error); }
  });

  router.post('/:id/attachment', async (req, res, next) => {
    try {
      const parsed = idParams.safeParse(req.params);
      const body = attachmentInput.safeParse(req.body);
      if (!parsed.success || !body.success) throw new ValidationError('Invalid attachment data');
      const request = await getRequest(parsed.data.id);
      const access = await getRequestAccess(req, 'attendance');
      if (!canManageTimeRequest(access, request.branch_id) &&
          (request.status !== 'pending' || (request.employee_id !== access.employeeId && request.created_by !== req.user!.id))) {
        throw new ForbiddenError('Attachment update denied');
      }
      const { previous_url, ...fields } = body.data;
      if (previous_url !== undefined && previous_url !== request.attachment_url) {
        throw new ConflictError('Attachments changed. Refresh and try again.');
      }
      const attachments = validateAttachments(req, fields, request.attachment_url);
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.time_requests.updateMany({
          where: { id: request.id, deleted_at: null, status: request.status, attachment_url: request.attachment_url },
          data: { ...fields, updated_at: new Date() },
        });
        if (!saved.count) throw new ConflictError('Time request changed. Refresh and try again.');
        const approval = await findRequestApproval(tx, 'time_request', request.id);
        if (approval) {
          const summary = z.record(z.string(), z.json()).parse(approval.request_summary);
          await tx.approval_instances.update({
            where: { id: approval.id }, data: { request_summary: { ...summary, attachments } },
          });
        }
        return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      }, { maxWait: 2000, timeout: 5000 });
      await audit(req, 'updated', updated, 'Updated Time Request attachment');
      const flow = await findRequestApproval(prisma, 'time_request', updated.id);
      return res.json({ success: true, data: {
        ...serialize(updated), approval_instance_id: flow?.id ?? null, can_view_approval: canViewApproval(flow, req.user!.id, access),
        approval_approver_names: flow ? approvalApproverNames(flow) : [],
      } });
    } catch (error) { next(error); }
  });
}
