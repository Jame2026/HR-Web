import { Router, type Request } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { recordRouter } from './record-router.js';
import { cacheService } from '../services/cache.service.js';
import { getOnboardingRequirementsController, saveOnboardingRequirementsController, startOnboardingController } from '../controllers/onboarding.controller.js';

/** Onboarding requests, documents and checklist tasks ('onboarding' / 'onboarding-checklist' modules). */
const onboarding = Router();
onboarding.use(authenticate);
onboarding.get('/requests/:id/requirements', getOnboardingRequirementsController);
onboarding.put('/requests/:id/requirements', saveOnboardingRequirementsController);
/** Audit trail of one onboarding request, for anyone who may see that request. */
onboarding.get('/requests/:id/activity', async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new ValidationError('Invalid ID');
    const request = await prisma.onboarding_requests.findFirst({ where: { id: req.params.id, deleted_at: null }, select: { id: true, employees: { select: { id: true, branch_id: true } } } });
    if (!request) throw new NotFoundError('Onboarding request not found');
    const access = await getModuleAccess(req, 'onboarding');
    if (!canAccessRecord(access, { employeeId: request.employees.id, branchId: request.employees.branch_id })) throw new ForbiddenError();
    const rows = await prisma.audit_logs.findMany({
      where: { module: { in: ['onboarding', 'onboarding-checklist', 'onboarding_requests'] }, entity_id: request.id },
      orderBy: { created_at: 'desc' }, take: 200,
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

/**
 * Candidate files (documents, CV) behind each onboarding request, keyed by request id. Only requests the
 * caller may see; the employee is matched to their candidate by candidate_id, then candidate_code, then email.
 */
onboarding.get('/requests/candidate-files', async (req, res, next) => {
  try {
    const ids = z.array(z.string().uuid()).max(500).safeParse(String(req.query.requestIds || '').split(',').map((v) => v.trim()).filter(Boolean));
    if (!ids.success) throw new ValidationError('Invalid requestIds');
    if (!ids.data.length) return res.json({ success: true, data: {} });
    const access = await getModuleAccess(req, 'onboarding');
    const requests = (await prisma.onboarding_requests.findMany({
      where: { id: { in: ids.data }, deleted_at: null },
      select: { id: true, employees: { select: { id: true, branch_id: true, candidate_id: true, candidate_code: true, email: true } } },
    })).filter((r) => canAccessRecord(access, { employeeId: r.employees.id, branchId: r.employees.branch_id }));
    const emps = requests.map((r) => r.employees);
    const byIds = emps.map((e) => e.candidate_id).filter((v): v is string => Boolean(v));
    const byCodes = emps.filter((e) => !e.candidate_id && e.candidate_code).map((e) => e.candidate_code!);
    const byEmails = emps.filter((e) => !e.candidate_id && !e.candidate_code && e.email).map((e) => e.email!);
    const or = [
      ...(byIds.length ? [{ id: { in: byIds } }] : []),
      ...(byCodes.length ? [{ candidate_code: { in: byCodes } }] : []),
      ...(byEmails.length ? [{ email: { in: byEmails, mode: 'insensitive' as const } }] : []),
    ];
    const cands = or.length ? await prisma.candidates.findMany({
      where: { OR: or },
      select: { id: true, email: true, candidate_code: true, full_name: true, documents: true, resume_url: true, resume_name: true },
    }) : [];
    const data: Record<string, (typeof cands)[number]> = {};
    for (const r of requests) {
      const e = r.employees;
      const cand = (e.candidate_id && cands.find((c) => c.id === e.candidate_id))
        || (e.candidate_code && cands.find((c) => c.candidate_code === e.candidate_code))
        || (e.email && cands.find((c) => c.email?.toLowerCase() === e.email!.toLowerCase()));
      if (cand) data[r.id] = cand;
    }
    res.json({ success: true, data });
  } catch (error) { next(error); }
});

onboarding.post('/start', startOnboardingController);

onboarding.use('/requests', recordRouter({
  model: 'onboarding_requests', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  softDelete: true, filters: ['employee_id', 'status', 'stage'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: ['candidate_code', 'candidate_id', 'location', 'resume_url', 'resume_name', 'phone', 'join_date', 'start_date', 'position'],
}));
onboarding.use('/documents', recordRouter({
  model: 'onboarding_documents', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  // New hires upload their own documents.
  selfFields: ['file_url', 'file_name', 'uploaded_at', 'status', 'notes'], selfCreate: true,
  softDelete: true, filters: ['employee_id', 'onboarding_request_id', 'status', 'stage', 'document_type'], orderBy: [{ created_at: 'asc' }],
}));
onboarding.use('/checklist-tasks', recordRouter({
  model: 'onboarding_checklist_tasks', module: 'onboarding-checklist', ownerPath: ['onboarding_requests', 'employees'],
  ownerColumn: 'onboarding_request_id', ownerModel: 'onboarding_requests', ownerModelPath: ['employees'],
  // Employees may complete their own checklist tasks.
  selfFields: ['completed', 'completed_at', 'completed_by'],
  softDelete: true, filters: ['onboarding_request_id', 'task_name', 'category', 'assigned_to', 'assigned_to_role'], orderBy: [{ sort_order: 'asc' }],
}));

/** Offboarding requests and tasks ('offboard' module). */
const offboarding = Router();
offboarding.use(authenticate);
offboarding.use('/requests', recordRouter({
  model: 'offboarding_requests', module: 'offboard', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  // No deleted_at column in the schema: refuse deletes rather than lose the record.
  allowDelete: false, filters: ['employee_id', 'status'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: ['candidate_code', 'candidate_id', 'location', 'resume_url', 'resume_name', 'phone', 'join_date', 'start_date', 'position'],
}));
offboarding.use('/tasks', recordRouter({
  model: 'offboarding_tasks', module: 'offboard', ownerPath: ['offboarding_requests', 'employees'],
  ownerColumn: 'offboarding_id', ownerModel: 'offboarding_requests', ownerModelPath: ['employees'],
  allowDelete: false, filters: ['offboarding_id', 'status', 'type'], orderBy: [{ created_at: 'asc' }],
}));

export const onboardingRoutes = onboarding;
export const offboardingRoutes = offboarding;
