import { Router, type Request, type RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authenticate } from '../../shared/middleware/auth.middleware.js';
import { assertRecordAccess, getModuleAccess, getRequestAccess } from '../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/http-error.js';
import { canFileForEmployee } from '../../services/request-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../it-management/assets/services/it-asset-access.js';
import { canAccessEmployeeInOrg } from '../it-management/assets/services/asset-org-scope.js';
import { cacheService } from '../../services/cache.service.js';
import { prepareRequestApproval } from './approval-flow.service.js';
import { accessChange, canReadRequests, changeRequestAccess, listRequestAccess, readableRequestModules } from './request-access.js';
import { loadApprovalSettings } from './approval-settings.service.js';
import { buildApprovalPreview, buildApprovalReview, canUserViewApproval, loadReviewerProfiles } from './approval-review.service.js';
import { legacyTimeRequestVoids } from '../attendance/services/time-request-voids.js';
import { applyApprovalDecisionToModule } from './approval-module-actions.js';
import { assignmentSchema, flowSchema, moduleLabels, moduleSchema, requestStartModules } from './approval-policy.js';
import { getApprovalModuleStore, approvalModuleStorageLock, loadDatabaseAcceptedModules } from './approval-module-settings.js';

const moduleCode = z.string().trim().max(60).regex(/^[a-z][a-z0-9_]*$/);
const moduleName = z.string().trim().min(1).max(120);

/** Runs `action` in a transaction that holds the module-storage lock and an exclusive lock per module code, so concurrent saves for the same module wait their turn. */
function runWithModuleLocks<T>(codes: string[], action: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock_shared(hashtextextended(${approvalModuleStorageLock}, 0))`;
    for (const code of [...codes].sort()) {
      const lockKey = 'approval_flow_module:' + code;
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    }
    return action(tx);
  });
}

export const approvalFlowRoutes = Router();
approvalFlowRoutes.use(authenticate);

/** Wraps a route: sends `{ success, data }`, and turns validation errors and duplicate-key conflicts into friendly HTTP errors. */
function jsonRouteHandler(action: (req: Request) => Promise<unknown>): RequestHandler {
  return async (req, res, next) => {
    try {
      const data = await action(req);
      return res.json({ success: true, data });
    } catch (error) {
      if (error instanceof z.ZodError) return next(new ValidationError(error.issues[0]?.message || 'Invalid approval flow'));
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return next(new ConflictError(req.path.startsWith('/modules')
          ? 'That module code is already in use'
          : 'That order is already in use for this module'));
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return next(new NotFoundError('Approval configuration not found'));
      }
      next(error);
    }
  };
}

/** Allows only global Super Admins; everyone else gets 403. */
const requireGlobalSuperAdmin: RequestHandler = async (req, _res, next) => {
  try {
    const access = await getRequestAccess(req, 'admin');
    if (!access.isSuperAdmin || !access.global) throw new ForbiddenError('Only global Super Admins can manage approval flows');
    next();
  } catch (error) { next(error); }
};

/** Everything the Approval Flows page needs (flows, assignments, roles, modules, reviewer names). */
approvalFlowRoutes.get('/settings', requireGlobalSuperAdmin, jsonRouteHandler(() => loadApprovalSettings()));

approvalFlowRoutes.get('/request-access/me', jsonRouteHandler(req => readableRequestModules(prisma, req.user!.employeeId)));
approvalFlowRoutes.get('/request-access', requireGlobalSuperAdmin, jsonRouteHandler(() => listRequestAccess()));
approvalFlowRoutes.put('/request-access', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  await changeRequestAccess(accessChange.parse(req.body), req.user!.id);
  return listRequestAccess();
}));

const moduleRegistrationSchema = z.object({ code: moduleSchema, name: moduleName }).strict();

/** Connects new approval modules; fails if any of them is already connected. */
async function registerApprovalModules(modules: z.infer<typeof moduleRegistrationSchema>[]) {
  const codes = modules.map(module => module.code);
  return runWithModuleLocks(codes, async tx => {
    const store = await getApprovalModuleStore(tx);
    const registered = (await store.list()).find(module => codes.some(code => code === module.code));
    if (registered) throw new ConflictError(`Module ${registered.code} is already connected`);
    for (const { code, name } of modules) {
      await store.save(code, name, true);
    }
    const readyModules = await loadDatabaseAcceptedModules(tx);
    return modules.map(module => ({ ...module, connected: readyModules.has(module.code) }));
  });
}

/** Connects one approval module. */
approvalFlowRoutes.post('/modules', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const [module] = await registerApprovalModules([moduleRegistrationSchema.parse(req.body)]);
  return module;
}));

/** Connects several approval modules at once. */
approvalFlowRoutes.post('/modules/bulk', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const modules = z.array(moduleRegistrationSchema).min(2).max(moduleSchema.options.length)
    .refine(items => new Set(items.map(item => item.code)).size === items.length, 'Each module can only be selected once')
    .parse(req.body);
  return registerApprovalModules(modules);
}));

/** Renames a module; the code stays fixed. */
approvalFlowRoutes.put('/modules/:code', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const code = moduleCode.parse(req.params.code);
  const { name } = z.object({ name: moduleName }).strict().parse(req.body);
  await runWithModuleLocks([code], async tx => {
    const store = await getApprovalModuleStore(tx);
    if (!(await store.list()).some(module => module.code === code)) throw new NotFoundError('Approval configuration not found');
    await store.save(code, name, true);
  });
  const module = moduleSchema.safeParse(code);
  return { code, name, connected: module.success && (await loadDatabaseAcceptedModules(prisma)).has(module.data) };
}));

/** Removes a module and deactivates its assignments. */
approvalFlowRoutes.delete('/modules/:code', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const code = moduleCode.parse(req.params.code);
  await runWithModuleLocks([code], async tx => {
    const store = await getApprovalModuleStore(tx);
    const module = (await store.list()).find(entry => entry.code === code);
    if (!module) throw new NotFoundError('Approval configuration not found');
    await store.save(code, module.name, false);
    await tx.approval_flow_assignments.updateMany({
      where: { module: code, is_active: true }, data: { is_active: false },
    });
  });
  return { code };
}));

/** Searches active employees for the Specific Employee reviewer picker. */
approvalFlowRoutes.get('/employees', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const search = z.string().max(120).default('').parse(req.query.search);
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null, status: 'active', ...(search ? { OR: [
      { display_name: { contains: search, mode: 'insensitive' } }, { first_name: { contains: search, mode: 'insensitive' } },
      { last_name: { contains: search, mode: 'insensitive' } }, { employee_code: { contains: search, mode: 'insensitive' } },
      ...(z.uuid().safeParse(search).success ? [{ id: search }] : []),
    ] } : {}) },
    select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true },
    take: 50, orderBy: [{ first_name: 'asc' }, { id: 'asc' }],
  });
  return employees.map(employee => ({
    id: employee.id, name: employee.display_name || [employee.last_name, employee.first_name].filter(Boolean).join(' '), code: employee.employee_code,
  }));
}));

/** Creates an approval flow. */
approvalFlowRoutes.post('/flows', requireGlobalSuperAdmin, jsonRouteHandler(async req =>
  prisma.approval_flows.create({ data: { ...flowSchema.parse(req.body), created_by: req.user!.id } })));
/** Updates a flow's name, steps and active flag. */
approvalFlowRoutes.put('/flows/:id', requireGlobalSuperAdmin, jsonRouteHandler(async req =>
  prisma.approval_flows.update({ where: { id: z.uuid().parse(req.params.id) }, data: flowSchema.parse(req.body) })));
/** Saves only the steps; refused when they changed since the caller loaded them. */
approvalFlowRoutes.put('/flows/:id/steps', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const id = z.uuid().parse(req.params.id);
  const { steps, expectedSteps } = z.object({
    steps: flowSchema.shape.steps,
    expectedSteps: z.array(z.json()),
  }).strict().parse(req.body);
  const saved = await prisma.approval_flows.updateMany({
    where: { id, steps: { equals: expectedSteps } },
    data: { steps },
  });
  if (!saved.count) throw new ConflictError('The approval steps changed. Refresh and try again.');
  return { count: saved.count };
}));
/** Deletes a flow that is not assigned and has no approval history. */
approvalFlowRoutes.delete('/flows/:id', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const id = z.uuid().parse(req.params.id);
  try {
    return await prisma.approval_flows.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictError('This flow is assigned or has approval history. Deactivate it to preserve that history.');
    }
    throw error;
  }
}));

type AssignmentFields = Omit<z.infer<typeof assignmentSchema>, 'module'>;
/** Creates or updates an assignment for each module after checking the modules are connected, the database accepts them, and the flow exists. */
async function saveApprovalAssignments(fields: AssignmentFields, modules: z.infer<typeof moduleSchema>[], id?: string) {
  return runWithModuleLocks(modules, async tx => {
    const store = await getApprovalModuleStore(tx);
    const registered = new Set((await store.list()).map(module => module.code));
    if (!modules.every(module => registered.has(module))) throw new ValidationError('Add each selected module before assigning an approval flow');
    const readyModules = await loadDatabaseAcceptedModules(tx);
    if (!modules.every(module => readyModules.has(module))) throw new ConflictError('A database update is required before assigning the selected modules');
    const unused = modules.find(module => !requestStartModules.has(module));
    if (fields.is_active && unused) throw new ValidationError(`${moduleLabels[unused]} does not use Global Approval yet`);
    const flow = await tx.approval_flows.findUnique({ where: { id: fields.flow_id } });
    if (!flow) throw new NotFoundError('Approval flow not found');
    if (fields.is_active && !flow.is_active) throw new ValidationError('Activate this flow before assigning it');
    if (modules.length === 1) {
      const data = { ...fields, module: modules[0] };
      return id ? tx.approval_flow_assignments.update({ where: { id }, data }) : tx.approval_flow_assignments.create({ data });
    }
    const conflict = await tx.approval_flow_assignments.findFirst({
      where: { module: { in: modules }, priority: fields.priority }, select: { module: true },
    });
    if (conflict) throw new ConflictError(`Order ${fields.priority} is already in use for ${moduleLabels[moduleSchema.parse(conflict.module)]}`);
    return tx.approval_flow_assignments.createMany({ data: modules.map(module => ({ ...fields, module })) });
  });
}
/** Assigns a flow to one module. */
approvalFlowRoutes.post('/assignments', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const { module, ...fields } = assignmentSchema.parse(req.body);
  return saveApprovalAssignments(fields, [module]);
}));
/** Assigns the same flow to several modules. */
approvalFlowRoutes.post('/assignments/bulk', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const { modules, fields } = z.object({
    modules: z.array(moduleSchema).min(2).max(moduleSchema.options.length)
      .refine(codes => new Set(codes).size === codes.length, 'Each module can only be selected once'),
    fields: assignmentSchema.omit({ module: true }),
  }).strict().parse(req.body);
  return saveApprovalAssignments(fields, modules);
}));
/** Updates, activates or deactivates an assignment. */
approvalFlowRoutes.put('/assignments/:id', requireGlobalSuperAdmin, jsonRouteHandler(async req => {
  const { module, ...fields } = assignmentSchema.parse(req.body);
  return saveApprovalAssignments(fields, [module], z.uuid().parse(req.params.id));
}));
/** Deletes an assignment. */
approvalFlowRoutes.delete('/assignments/:id', requireGlobalSuperAdmin, jsonRouteHandler(async req =>
  prisma.approval_flow_assignments.delete({ where: { id: z.uuid().parse(req.params.id) } })));

const previewQuerySchema = z.object({ module: moduleSchema, employeeId: z.uuid(), leaveDays: z.coerce.number().nonnegative().optional() });
const decisionBodySchema = z.object({
  action: z.enum(['approve', 'reject', 'cancel']), remark: z.string().trim().min(1).max(2000), version: z.number().int().nonnegative(),
}).strict();
/** Module permission a user needs to preview the approval of a request for an employee. */
const previewModuleAccess = {
  overtime: 'attendance', leave: 'leave', time_request: 'attendance', mission: 'missions', asset_purchase: 'it-management', asset_repair: 'it-management',
} as const;

/** Shows the flow and approvers a new request for this employee would get. */
approvalFlowRoutes.get('/preview', jsonRouteHandler(async req => {
  const input = previewQuerySchema.parse(req.query);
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
}));

/** One approval for its reviewers, CCs, requester or a Super Admin. */
approvalFlowRoutes.get('/reviews/:id', jsonRouteHandler(async req => {
  const instance = await prisma.approval_instances.findUnique({ where: { id: z.uuid().parse(req.params.id) } });
  const user = req.user!;
  const visible = instance && (canUserViewApproval(instance, user.id) || (await getRequestAccess(req, 'admin')).isSuperAdmin
    || await canReadRequests(prisma, instance.module, user.employeeId));
  if (!instance || !visible) throw new NotFoundError('Approval request not found');
  const review = {
    ...buildApprovalReview(instance, { userId: user.id, employeeId: user.employeeId ?? null }),
    ...((instance.module === 'mission' || instance.module === 'time_request') && {
      reviewerProfiles: await loadReviewerProfiles(prisma, instance),
    }),
  };
  if (['time_request', 'overtime'].includes(instance.module) && instance.status === 'cancelled') {
    const query = { where: { id: instance.request_id }, select: { status: true } } as const;
    const request = instance.module === 'overtime'
      ? await prisma.overtime_records.findUnique(query)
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
  if ((instance.module === 'asset_purchase' || instance.module === 'asset_repair') &&
      !(await getAssetAccess(req)).canActOnAssetRequest) {
    return { ...review, canDecide: false, canCancel: false };
  }
  return review;
}));

/** Approves, rejects or cancels an approval and updates the request it belongs to. */
approvalFlowRoutes.post('/reviews/:id/decisions', jsonRouteHandler(async req => {
  const id = z.uuid().parse(req.params.id);
  const input = decisionBodySchema.parse(req.body);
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
}));
