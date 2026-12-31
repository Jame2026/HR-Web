import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { assertNotPriorSigner } from '../policies/recruitment-policy.js';
import { createHiringJobPosting } from './hiring-approval.js';
import { assertHiringFlowEditable, startHiringFlow } from './hiring-flow.js';
import { decideRecruitmentFlow, findRecruitmentFlow, withFlowAccess } from './recruitment-flow.js';

const EDITABLE_STATUSES = ['pending', 'pending_branch_review'];

type StagePermission = 'hiring_requests_branch_approve' | 'hiring_requests_hr_review' | 'hiring_requests_hr_admin_approve' | 'hiring_requests_chairman_approve';
type HiringInput = {
  title?: string; department?: string; division?: string | null; company?: string | null; business_unit?: string | null;
  site?: string | null; branch_id?: string | null; position_type?: string; replacement_for_id?: string | null;
  replacement_for_name?: string | null; location?: string | null; target_joining_date?: string | null; job_description?: string | null;
  jd_summary?: string | null; jd_responsibilities?: string | null; jd_requirements?: string | null; jd_qualifications?: string | null;
  jd_reporting_line?: string | null; jd_template_id?: string | null; hiring_manager_id?: string | null; hiring_manager_name?: string | null;
  assigned_recruiter_id?: string | null; assigned_recruiter_name?: string | null; headcount?: number; employment_type?: string;
  employee_level?: string | null; contract_type?: string | null; employee_type?: string | null; salary_min?: number | null;
  salary_max?: number | null; justification?: string | null; urgency?: string;
};

type Role = {
  id: string; name: string; is_admin: boolean; branch_id: string | null; allowed_modules: string[];
  hiring_requests_branch_approve: boolean; hiring_requests_hr_review: boolean;
  hiring_requests_hr_admin_approve: boolean; hiring_requests_chairman_approve: boolean;
};

export class HiringRequestService {
  private async context(req: Request) {
    if (!req.user?.id) throw new ForbiddenError('Authentication is required');
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { id: true, name: true, is_admin: true, branch_id: true, allowed_modules: true, hiring_requests_branch_approve: true, hiring_requests_hr_review: true, hiring_requests_hr_admin_approve: true, hiring_requests_chairman_approve: true } } },
      orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles as Role | undefined;
    if (!role) throw new ForbiddenError('A hiring role is required');
    const global = !role.branch_id && (role.is_admin || role.allowed_modules.includes('*'));
    const access = global || role.is_admin || role.allowed_modules.includes('hire') || role.hiring_requests_branch_approve || role.hiring_requests_hr_review || role.hiring_requests_hr_admin_approve || role.hiring_requests_chairman_approve;
    if (!access) throw new ForbiddenError('Hiring access is required');
    const allBranches = global || (!role.branch_id && role.allowed_modules.includes('hire'));
    return { role, global, allBranches, branchId: global || allBranches ? null : role.branch_id || req.user.branchId || null };
  }

  private assertBranch(context: Awaited<ReturnType<HiringRequestService['context']>>, branchId: string | null) {
    if (!context.allBranches && context.branchId && context.branchId !== branchId) throw new ForbiddenError('This requisition is outside your branch scope');
    if (!context.allBranches && !context.branchId && branchId) throw new ForbiddenError('Branch-scoped access is required for this requisition');
  }

  private canManage(context: Awaited<ReturnType<HiringRequestService['context']>>) {
    return context.global || context.role.is_admin || context.role.allowed_modules.includes('*') || context.role.allowed_modules.includes('hire');
  }

  private async validateEmployeeReferences(context: Awaited<ReturnType<HiringRequestService['context']>>, branchId: string | null, input: HiringInput): Promise<HiringInput> {
    const names: Partial<HiringInput> = {};
    for (const [idField, nameField] of [
      ['hiring_manager_id', 'hiring_manager_name'],
      ['assigned_recruiter_id', 'assigned_recruiter_name'],
      ['replacement_for_id', 'replacement_for_name'],
    ] as const) {
      const employeeId = input[idField];
      if (!employeeId) {
        if (employeeId === null) names[nameField] = null;
        continue;
      }
      const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true, display_name: true, full_name: true, first_name: true, last_name: true } });
      if (!employee) throw new ValidationError(`${idField} does not identify an active employee`);
      this.assertBranch(context, employee.branch_id);
      if (!context.allBranches && branchId && employee.branch_id !== branchId) throw new ForbiddenError(`${idField} must belong to the requisition branch`);
      names[nameField] = employee.display_name || employee.full_name || `${employee.first_name} ${employee.last_name}`.trim();
    }
    return { ...input, ...names };
  }

  async list(req: Request, branchId?: string) {
    const context = await this.context(req);
    if (branchId) this.assertBranch(context, branchId);
    const requestedBranch = branchId ? { branch_id: branchId } : {};
    const rows = await prisma.hiring_requests.findMany({
      where: { deleted_at: null, ...(context.allBranches ? requestedBranch : { branch_id: context.branchId }) },
      include: { branches: { select: { id: true, name: true } } },
      orderBy: [{ created_at: 'desc' }], take: 1000,
    });
    return withFlowAccess('hiring_request', req, rows);
  }

  async get(req: Request, id: string) {
    const context = await this.context(req);
    const row = await prisma.hiring_requests.findFirst({ where: { id, deleted_at: null }, include: { branches: { select: { id: true, name: true } } } });
    if (!row) throw new NotFoundError('Hiring requisition not found');
    this.assertBranch(context, row.branch_id);
    return row;
  }

  async create(req: Request, input: HiringInput) {
    const context = await this.context(req);
    if (!this.canManage(context) && !context.role.hiring_requests_branch_approve) throw new ForbiddenError('You cannot submit hiring requisitions');
    const branchId = input.branch_id ?? context.branchId;
    this.assertBranch(context, branchId);
    input = await this.validateEmployeeReferences(context, branchId, input);
    const employee = req.user?.employeeId
      ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { id: true, display_name: true, full_name: true, first_name: true, last_name: true, email: true } })
      : null;
    const actorName = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'Authenticated user';
    const prefix = `REQ-${new Date().getFullYear()}-`;
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${prefix}, 0))`;
      const last = await tx.hiring_requests.findFirst({ where: { requisition_id: { startsWith: prefix } }, orderBy: { requisition_id: 'desc' }, select: { requisition_id: true } });
      const previous = Number(last?.requisition_id?.split('-').at(-1) || 0);
      const requisition_id = `${prefix}${String(previous + 1).padStart(4, '0')}`;
      const data = {
        ...input,
        title: (input.title || '').trim(),
        department: (input.department || '').trim(),
        ...(input.target_joining_date !== undefined ? { target_joining_date: input.target_joining_date ? new Date(`${input.target_joining_date}T00:00:00.000Z`) : null } : {}),
        branch_id: branchId,
        requested_by_id: req.user?.employeeId ?? null,
        requested_by_name: actorName,
        requested_by_email: req.user?.email ?? employee?.email ?? null,
        requisition_id,
        status: 'pending',
        branch_approved_by: null,
        branch_approved_at: null,
        stage_entered_at: new Date(),
      };
      const created = await tx.hiring_requests.create({ data, include: { branches: { select: { id: true, name: true } } } });
      await startHiringFlow(tx, req, created);
      await tx.audit_logs.create({ data: { module: 'hire', action: 'created', entity_type: 'hiring_request', entity_id: created.id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `Created hiring requisition ${requisition_id}`, metadata: { actor_id: req.user!.id, signed: true } } });
      return created;
    });
  }

  async update(req: Request, id: string, input: HiringInput) {
    const context = await this.context(req);
    const existing = await this.get(req, id);
    const owns = Boolean(req.user?.employeeId && existing.requested_by_id === req.user.employeeId);
    if (!owns && !this.canManage(context)) throw new ForbiddenError('Only the requester or hiring administrator can edit this requisition');
    if (!EDITABLE_STATUSES.includes(existing.status)) throw new ConflictError('This requisition can no longer be edited once review has started');
    const nextBranch = input.branch_id === undefined ? existing.branch_id : input.branch_id;
    this.assertBranch(context, nextBranch);
    input = await this.validateEmployeeReferences(context, nextBranch, input);
    const allowed = { ...input, ...(input.target_joining_date !== undefined ? { target_joining_date: input.target_joining_date ? new Date(`${input.target_joining_date}T00:00:00.000Z`) : null } : {}) };
    return prisma.$transaction(async (tx) => {
      await assertHiringFlowEditable(tx, id, nextBranch !== existing.branch_id);
      const changed = await tx.hiring_requests.updateMany({ where: { id, status: existing.status, deleted_at: null }, data: allowed });
      if (changed.count !== 1) throw new ConflictError('The requisition changed; reload and try again');
      if (existing.job_posting_id) {
        await tx.job_postings.updateMany({ where: { id: existing.job_posting_id, deleted_at: null }, data: {
          title: input.title, department: input.department, description: input.job_description || input.jd_summary || '',
          salary_min: input.salary_min, salary_max: input.salary_max, type: input.employment_type,
        } });
      }
      await tx.audit_logs.create({ data: { module: 'hire', action: 'updated', entity_type: 'hiring_request', entity_id: id, branch_id: existing.branch_id, actor_name: await actorDisplayName(req), actor_role: req.user?.role || 'Staff', description: `Updated hiring requisition ${existing.requisition_id || id}` } });
      return tx.hiring_requests.findUniqueOrThrow({ where: { id }, include: { branches: { select: { id: true, name: true } } } });
    });
  }

  async assignRecruiter(req: Request, id: string, employeeId: string | null) {
    const context = await this.context(req);
    if (!context.global && !context.role.hiring_requests_hr_review && !context.role.hiring_requests_hr_admin_approve && !this.canManage(context)) throw new ForbiddenError('HR assignment permission is required');
    const existing = await this.get(req, id);
    let name: string | null = null;
    if (employeeId) {
      const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, display_name: true, full_name: true, first_name: true, last_name: true, branch_id: true } });
      if (!employee) throw new ValidationError('Assigned recruiter was not found');
      this.assertBranch(context, employee.branch_id);
      name = employee.display_name || employee.full_name || `${employee.first_name} ${employee.last_name}`.trim();
    }
    const actorName = await actorDisplayName(req);
    return prisma.$transaction(async (tx) => {
      const row = await tx.hiring_requests.update({ where: { id }, data: { hr_assigned_to_id: employeeId, hr_assigned_to_name: name, assigned_recruiter_id: employeeId, assigned_recruiter_name: name } });
      await tx.audit_logs.create({ data: { module: 'hire', action: 'updated', entity_type: 'hiring_request', entity_id: id, branch_id: existing.branch_id, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: name ? `Assigned recruiter ${name} to hiring requisition ${existing.requisition_id || id}` : `Removed recruiter from hiring requisition ${existing.requisition_id || id}` } });
      return row;
    });
  }

  async decide(req: Request, id: string, action: 'approve' | 'reject', reason?: string) {
    const context = await this.context(req);
    const existing = await this.get(req, id);
    if (await findRecruitmentFlow('hiring_request', id)) {
      await decideRecruitmentFlow('hiring_request', req, id, action, reason?.trim() || '', await actorDisplayName(req));
      const request = await this.get(req, id);
      const job = request.job_posting_id ? await prisma.job_postings.findUnique({ where: { id: request.job_posting_id } }) : null;
      return { request, job };
    }
    const stage: Record<string, { permission: StagePermission; next: string }> = {
      pending: { permission: 'hiring_requests_branch_approve', next: 'pending_hr_review' },
      pending_branch_review: { permission: 'hiring_requests_branch_approve', next: 'pending_hr_review' },
      pending_hr_review: { permission: 'hiring_requests_hr_review', next: 'pending_hr_admin_review' },
      pending_hr_admin_review: { permission: 'hiring_requests_hr_admin_approve', next: 'pending_chairman_review' },
      pending_chairman_review: { permission: 'hiring_requests_chairman_approve', next: 'approved' },
    };
    const current = stage[existing.status];
    if (!current) throw new ConflictError('This requisition is not awaiting a decision');
    if (!context.global && !context.role[current.permission]) throw new ForbiddenError('You are not authorized to decide this approval stage');
    if (existing.requested_by_id && existing.requested_by_id === req.user?.employeeId) throw new ForbiddenError('You cannot decide a requisition you requested');
    await assertNotPriorSigner('hiring_request', id, req.user!.id);
    const actor = await actorDisplayName(req);
    const timestamp = new Date();
    return prisma.$transaction(async (tx) => {
      const update: Record<string, unknown> = { status: action === 'reject' ? 'rejected' : current.next, stage_entered_at: timestamp };
      if (action === 'reject') {
        update.reviewed_by = actor; update.reviewed_at = timestamp; update.rejection_reason = reason?.trim();
      } else if (existing.status === 'pending' || existing.status === 'pending_branch_review') {
        update.branch_approved_by = actor; update.branch_approved_at = timestamp;
      } else if (existing.status === 'pending_hr_review') {
        update.hr_reviewed_by = actor; update.hr_reviewed_at = timestamp;
      } else if (existing.status === 'pending_hr_admin_review') {
        update.hr_admin_approved_by = actor; update.hr_admin_approved_at = timestamp;
      } else {
        update.chairman_approved_by = actor; update.chairman_approved_at = timestamp; update.reviewed_by = actor; update.reviewed_at = timestamp;
      }
      const changed = await tx.hiring_requests.updateMany({ where: { id, status: existing.status, deleted_at: null }, data: update });
      if (changed.count !== 1) throw new ConflictError('Another reviewer has already changed this requisition');

      let job = null;
      if (action === 'approve' && existing.status === 'pending_chairman_review') {
        job = await createHiringJobPosting(tx, existing);
        await tx.hiring_requests.update({ where: { id }, data: { job_posting_id: job.id } });
      }
      const finalRow = await tx.hiring_requests.findUniqueOrThrow({ where: { id }, include: { branches: { select: { id: true, name: true } } } });
      await tx.audit_logs.create({ data: { module: 'hire', action: action === 'approve' ? 'approved' : 'rejected', entity_type: 'hiring_request', entity_id: id, branch_id: existing.branch_id, actor_name: actor, actor_role: req.user?.role || 'Staff', description: `${action === 'approve' ? 'Approved' : 'Rejected'} ${existing.status} hiring requisition ${existing.requisition_id || id}`, metadata: { actor_id: req.user!.id, signed: true, ...(action === 'reject' ? { reason: reason?.trim() } : {}) } } });
      return { request: finalRow, job };
    });
  }

  async softDelete(req: Request, id: string) {
    const context = await this.context(req);
    const existing = await this.get(req, id);
    const owns = Boolean(req.user?.employeeId && existing.requested_by_id === req.user.employeeId);
    if (!owns && !context.global) throw new ForbiddenError('Only the requester or a global administrator can delete this requisition');
    if (existing.job_posting_id || existing.status === 'approved') throw new ConflictError('An approved requisition with a job posting cannot be deleted');
    const actorName = await actorDisplayName(req);
    await prisma.$transaction(async (tx) => {
      const changed = await tx.hiring_requests.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: actorName } });
      if (changed.count !== 1) throw new ConflictError('This requisition was already deleted');
      await tx.audit_logs.create({ data: { module: 'hire', action: 'deleted', entity_type: 'hiring_request', entity_id: id, branch_id: existing.branch_id, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `Deleted hiring requisition ${existing.requisition_id || id}` } });
    });
    return { id, deleted: true };
  }
}

export const hiringRequestService = new HiringRequestService();
