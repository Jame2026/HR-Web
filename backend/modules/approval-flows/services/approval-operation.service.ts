import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';
import { isGlobalSuperAdmin } from '../../../services/module-access-policy.js';
import { canFileForEmployee } from '../../../services/request-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../../it-management/assets/services/it-asset-access.js';
import { canAccessEmployeeInOrg } from '../../it-management/assets/services/asset-org-scope.js';
import { cacheService } from '../../../services/cache.service.js';
import { prepareRequestApproval, readApprovalState } from './approval-flow.service.js';
import { canReadRequests } from './request-access.js';
import { buildApprovalPreview, buildApprovalReview, canUserViewApproval, loadPreviewReviewerProfiles, loadReviewerProfiles } from './approval-review.service.js';
import { legacyTimeRequestVoids } from '../../time-requests/services/time-request-voids.js';
import { applyApprovalDecisionToModule } from './approval-module-actions.js';
import type { PreviewQuery, DecisionInput } from '../validators/approval-flow.validator.js';

const previewModuleAccess = {
  overtime: 'overtime', leave: 'leave', time_request: 'attendance', mission: 'missions', asset_purchase: 'it-management', asset_repair: 'it-management',
  hiring_request: 'hire', offer_letter: 'hire',
} as const;

function loadPreviewEmployee(id: string) {
  return prisma.employees.findFirst({
    where: { id, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true, department: true, division: true },
  });
}

type PreviewEmployee = NonNullable<Awaited<ReturnType<typeof loadPreviewEmployee>>>;

async function loadPreviewGuard(req: Request, module: PreviewQuery['module']): Promise<(employee: PreviewEmployee) => void> {
  if (module === 'mission' || module === 'time_request') {
    const access = await getRequestAccess(req, previewModuleAccess[module]);
    return (employee) => {
      if (!canFileForEmployee(access, employee)) throw new ForbiddenError('Approval preview access denied');
    };
  }
  if (module === 'asset_purchase' || module === 'asset_repair') {
    const access = await requireAssetManagement(req);
    return (employee) => {
      assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
      if (access.employeeId !== employee.id && !canAccessEmployeeInOrg(access.orgScope, employee)) {
        throw new ForbiddenError('Approval preview access denied');
      }
    };
  }
  const access = await getModuleAccess(req, previewModuleAccess[module]);
  return (employee) => assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id });
}

export async function previewApproval(req: Request, input: PreviewQuery) {
  const loadingGuard = loadPreviewGuard(req, input.module);
  const preparing = prepareRequestApproval(prisma, {
    module: input.module, employeeId: input.employeeId, creator: req.user!.id, leaveDays: input.leaveDays,
  });
  loadingGuard.catch(() => undefined);
  preparing.catch(() => undefined);
  const employee = await loadPreviewEmployee(input.employeeId);
  if (!employee) throw new NotFoundError('Employee not found');
  const assertAllowed = await loadingGuard;
  assertAllowed(employee);
  const prepared = await preparing;
  if (!prepared) return null;
  const preview = buildApprovalPreview(prepared);
  return { ...preview, reviewerProfiles: await loadPreviewReviewerProfiles(prisma, prepared.snapshot) };
}

async function decidesAnyLeave(req: Request, instance: { module: string; employee_id: string | null }) {
  if (instance.module !== 'leave') return false;
  const access = await getModuleAccess(req, 'leave');
  return isGlobalSuperAdmin(access) && !(access.employeeId && access.employeeId === instance.employee_id);
}

async function administratorName(req: Request) {
  const employee = req.user?.employeeId ? await prisma.employees.findFirst({
    where: { id: req.user.employeeId }, select: { display_name: true, first_name: true, last_name: true },
  }) : null;
  return employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || req.user?.email || 'Super Admin';
}

export async function reviewApproval(req: Request, id: string) {
  const instance = await prisma.approval_instances.findUnique({ where: { id } });
  const user = req.user!;
  const visible = instance && (canUserViewApproval(instance, user.id) || (await getRequestAccess(req, 'admin')).isSuperAdmin
    || await canReadRequests(prisma, instance.module, user.employeeId));
  if (!instance || !visible) throw new NotFoundError('Approval request not found');
  const review = {
    ...buildApprovalReview(instance, { userId: user.id, employeeId: user.employeeId ?? null }),
    ...(instance.status === 'pending' && await decidesAnyLeave(req, instance) && { canDecide: true }),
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

function opensAllSteps(flowSnapshot: unknown) {
  return (flowSnapshot as { parallel?: unknown } | null)?.parallel === true;
}

export async function decideApproval(req: Request, id: string, input: DecisionInput) {
  const user = req.user!;
  const target = await prisma.approval_instances.findUnique({ where: { id }, select: { module: true, employee_id: true } });
  const administrator = target && input.action !== 'cancel' && await decidesAnyLeave(req, target)
    ? { name: await administratorName(req) } : undefined;
  const result = await prisma.$transaction(async tx => {
    const instance = await tx.approval_instances.findUnique({ where: { id } });
    if (!instance || (!administrator && !canUserViewApproval(instance, user.id))) throw new NotFoundError('Approval request not found');
    if ((instance.module === 'asset_purchase' || instance.module === 'asset_repair') &&
        !(await getAssetAccess(req, tx)).canActOnAssetRequest) {
      throw new ForbiddenError('Asset requests are read-only for this account');
    }
    if (instance.version !== input.version && !opensAllSteps(instance.flow_snapshot)) throw new ConflictError('The approval changed. Refresh and try again.');
    const actor = { userId: user.id, employeeId: user.employeeId ?? null };
    return applyApprovalDecisionToModule(tx, instance, actor, input.action, input.remark, administrator?.name || user.email || 'Employee', 'requester', administrator);
  });
  cacheService.invalidatePrefix('attendance:');
  cacheService.invalidatePrefix('leaves:');
  cacheService.invalidatePrefix('http:');
  return { status: result.status };
}
