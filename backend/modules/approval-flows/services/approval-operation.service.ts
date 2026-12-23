import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';
import { canFileForEmployee } from '../../../services/request-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../../it-management/assets/services/it-asset-access.js';
import { canAccessEmployeeInOrg } from '../../it-management/assets/services/asset-org-scope.js';
import { cacheService } from '../../../services/cache.service.js';
import { prepareRequestApproval, readApprovalState } from './approval-flow.service.js';
import { canReadRequests } from './request-access.js';
import { buildApprovalPreview, buildApprovalReview, canUserViewApproval, loadReviewerProfiles } from './approval-review.service.js';
import { legacyTimeRequestVoids } from '../../time-requests/services/time-request-voids.js';
import { applyApprovalDecisionToModule } from './approval-module-actions.js';
import type { PreviewQuery, DecisionInput } from '../validators/approval-flow.validator.js';

const previewModuleAccess = {
  overtime: 'attendance', leave: 'leave', time_request: 'attendance', mission: 'missions', asset_purchase: 'it-management', asset_repair: 'it-management',
} as const;

export async function previewApproval(req: Request, input: PreviewQuery) {
  const employee = await prisma.employees.findFirst({
    where: { id: input.employeeId, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true, department: true, division: true },
  });
  if (!employee) throw new NotFoundError('Employee not found');
  const user = req.user!;
  if (input.module === 'mission' || input.module === 'time_request') {
    const access = await getRequestAccess(req, previewModuleAccess[input.module]);
    if (!canFileForEmployee(access, employee)) throw new ForbiddenError('Approval preview access denied');
  } else if (input.module === 'asset_purchase' || input.module === 'asset_repair') {
    const access = await requireAssetManagement(req);
    assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
    if (access.employeeId !== employee.id && !canAccessEmployeeInOrg(access.orgScope, employee)) {
      throw new ForbiddenError('Approval preview access denied');
    }
  } else {
    const access = await getModuleAccess(req, previewModuleAccess[input.module]);
    assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id });
  }
  const prepared = await prepareRequestApproval(prisma, {
    module: input.module, employeeId: employee.id, branchId: employee.branch_id, creator: user.id, leaveDays: input.leaveDays,
  });
  return prepared ? buildApprovalPreview(prepared) : null;
}

export async function reviewApproval(req: Request, id: string) {
  const instance = await prisma.approval_instances.findUnique({ where: { id } });
  const user = req.user!;
  const visible = instance && (canUserViewApproval(instance, user.id) || (await getRequestAccess(req, 'admin')).isSuperAdmin
    || await canReadRequests(prisma, instance.module, user.employeeId));
  if (!instance || !visible) throw new NotFoundError('Approval request not found');
  const review = {
    ...buildApprovalReview(instance, { userId: user.id, employeeId: user.employeeId ?? null }),
    ...(['leave', 'mission', 'time_request'].includes(instance.module) && {
      reviewerProfiles: await loadReviewerProfiles(prisma, instance),
    }),
  };
  if (['time_request', 'overtime', 'mission'].includes(instance.module) && instance.status === 'cancelled') {
    const query = { where: { id: instance.request_id }, select: { status: true } } as const;
    const request = instance.module === 'overtime'
      ? await prisma.overtime_records.findUnique(query)
      : instance.module === 'mission'
        ? await prisma.missions.findUnique(query)
        : await prisma.time_requests.findUnique(query);
    const voided = request?.status === 'voided' || (instance.module === 'time_request' && request?.status === 'cancelled' &&
      (await legacyTimeRequestVoids([instance.request_id])).has(instance.request_id));
    if (voided) {
      return {
        ...review, status: 'voided',
        decisions: review.decisions.map(item => item.action === 'cancel' ? { ...item, action: 'void' } : item),
      };
    }
  }
  if (instance.module === 'leave' && instance.status === 'cancelled') {
    const cancelledBy = readApprovalState(instance).decisions.find(item => item.action === 'cancel')?.userId;
    if (cancelledBy && !instance.requester_user_ids.includes(cancelledBy)) {
      return {
        ...review, status: 'voided',
        decisions: review.decisions.map(item => item.action === 'cancel' ? { ...item, action: 'void' } : item),
      };
    }
  }
  if ((instance.module === 'asset_purchase' || instance.module === 'asset_repair') &&
      !(await getAssetAccess(req)).canActOnAssetRequest) {
    return { ...review, canDecide: false, canCancel: false };
  }
  return review;
}

export async function decideApproval(req: Request, id: string, input: DecisionInput) {
  const user = req.user!;
  const result = await prisma.$transaction(async tx => {
    const instance = await tx.approval_instances.findUnique({ where: { id } });
    if (!instance || !canUserViewApproval(instance, user.id)) throw new NotFoundError('Approval request not found');
    if ((instance.module === 'asset_purchase' || instance.module === 'asset_repair') &&
        !(await getAssetAccess(req, tx)).canActOnAssetRequest) {
      throw new ForbiddenError('Asset requests are read-only for this account');
    }
    if (instance.version !== input.version) throw new ConflictError('The approval changed. Refresh and try again.');
    const actor = { userId: user.id, employeeId: user.employeeId ?? null };
    return applyApprovalDecisionToModule(tx, instance, actor, input.action, input.remark, user.email || 'Employee');
  });
  cacheService.invalidatePrefix('attendance:');
  cacheService.invalidatePrefix('leaves:');
  cacheService.invalidatePrefix('http:');
  return { status: result.status };
}
