import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';
import type { z } from 'zod';
import type { AdvanceContractSchema, CreateContractSchema, UpdateContractSchema } from '../validators/employment-contract.validator.js';

type CreateContract = z.infer<typeof CreateContractSchema>;
type UpdateContract = z.infer<typeof UpdateContractSchema>;
type AdvanceContract = z.infer<typeof AdvanceContractSchema>;

export class EmploymentContractService {
  private async record(req: Request, id: string) {
    if (id.length > 100 || !/^[A-Za-z0-9_-]+$/.test(id)) throw new NotFoundError('Contract not found');
    const access = await getModuleAccess(req, 'hire');
    const row = await prisma.employment_contracts.findFirst({ where: { id, deleted_at: null } });
    if (!row) throw new NotFoundError('Contract not found');
    assertRecordAccess(access, { branchId: row.branch_id }, { allowOwn: false });
    return { row, access };
  }

  async list(req: Request, candidateId?: string) {
    const access = await requireModuleAccess(req, 'hire');
    const branchFilter = !access.global && access.branchId ? { branch_id: access.branchId } : {};
    const rows = await prisma.employment_contracts.findMany({
      where: { deleted_at: null, ...(candidateId ? { candidate_id: candidateId } : {}), ...branchFilter },
      orderBy: { created_at: 'desc' }, take: 1000,
    });
    return rows.map((row) => serializeModelRow('employment_contracts', row));
  }

  async get(req: Request, id: string) {
    const { row } = await this.record(req, id);
    return serializeModelRow('employment_contracts', row);
  }

  async create(req: Request, input: CreateContract) {
    const access = await requireModuleAccess(req, 'hire');
    const candidate = await prisma.candidates.findFirst({ where: { id: input.candidate_id, deleted_at: null }, include: { job_postings: { select: { branch_id: true } } } });
    if (!candidate) throw new NotFoundError('Candidate not found');
    const offer = input.offer_id ? await prisma.offer_letters.findFirst({ where: { id: input.offer_id, candidate_id: candidate.id, deleted_at: null }, select: { id: true, branch_id: true } }) : null;
    if (input.offer_id && !offer) throw new NotFoundError('Related offer not found for this candidate');
    const branchId = offer?.branch_id ?? candidate.job_postings?.branch_id ?? input.branch_id ?? null;
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (input.branch_id && branchId && input.branch_id !== branchId) throw new ForbiddenError('Contract branch must match the candidate or offer branch');
    const employee = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    const actor = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'HR User';
    const prefix = `CNT-${new Date().getFullYear()}-`;
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${prefix}, 0))`;
      const last = await tx.employment_contracts.findFirst({ where: { contract_number: { startsWith: prefix } }, orderBy: { contract_number: 'desc' }, select: { contract_number: true } });
      const previous = Number(last?.contract_number.split('-').at(-1) || 0);
      const row = await tx.employment_contracts.create({ data: {
        id: randomUUID(), contract_number: `${prefix}${String(previous + 1).padStart(4, '0')}`,
        candidate_id: candidate.id, candidate_name: candidate.full_name, candidate_email: candidate.email,
        job_posting_id: candidate.job_posting_id, branch_id: branchId, offer_id: offer?.id ?? null,
        offer_reference: input.offer_reference ?? null,
        position_title: input.position_title, department: input.department, business_unit_name: input.business_unit_name,
        contract_type: input.contract_type, start_date: input.start_date, end_date: input.end_date ?? null,
        probation_months: input.probation_months, monthly_salary: input.monthly_salary, currency: input.currency,
        work_schedule: input.work_schedule ?? null, work_location: input.work_location ?? null, contract_url: input.contract_url ?? null,
        status: 'draft', created_by_name: actor,
      } });
      await tx.audit_logs.create({ data: { module: 'hire', action: 'created', entity_type: 'employment_contract', entity_id: row.id, branch_id: branchId, actor_name: actor, actor_role: req.user?.role || 'Staff', description: `Created contract ${row.contract_number} for ${candidate.full_name}` } });
      return serializeModelRow('employment_contracts', row);
    });
  }

  async update(req: Request, id: string, input: UpdateContract) {
    const { row } = await this.record(req, id);
    await requireModuleAccess(req, 'hire');
    if (row.status !== 'draft') throw new ConflictError('Only draft contracts can be edited');
    const data = { ...input, updated_at: new Date() };
    const changed = await prisma.employment_contracts.updateMany({ where: { id, status: 'draft', deleted_at: null }, data });
    if (changed.count !== 1) throw new ConflictError('The contract changed; reload and try again');
    return this.get(req, id);
  }

  private async actorRole(req: Request) {
    return prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { is_admin: true, hiring_requests_hr_review: true, hiring_requests_hr_admin_approve: true, hiring_requests_chairman_approve: true } } },
      orderBy: { updated_at: 'desc' },
    }).then((assignment) => assignment?.app_roles);
  }

  async advance(req: Request, id: string, input: AdvanceContract) {
    const { row, access } = await this.record(req, id);
    const roles = await this.actorRole(req);
    if (!roles) throw new ForbiddenError('A recruitment role is required');
    const transitions: Record<string, { from: string[]; permission: boolean }> = {
      hr_director_approval: { from: ['draft', 'hr_review'], permission: roles.hiring_requests_hr_review },
      chairwoman_approval: { from: ['hr_director_approval'], permission: roles.hiring_requests_hr_admin_approve },
      issued: { from: ['chairwoman_approval'], permission: roles.hiring_requests_chairman_approve },
      signed: { from: ['issued'], permission: access.hasModule },
      completed: { from: ['signed'], permission: access.hasModule },
    };
    const transition = transitions[input.stage];
    if (!transition.from.includes(row.status)) throw new ConflictError(`Contract cannot move from ${row.status} to ${input.stage}`);
    if (!access.global && !roles.is_admin && !transition.permission) throw new ForbiddenError('You are not authorized for this contract stage');
    const employee = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    const actor = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || req.user?.email || 'HR User';
    const now = new Date();
    const data: Record<string, unknown> = { status: input.stage, updated_at: now };
    if (input.stage === 'hr_director_approval') Object.assign(data, { hr_reviewer_name: actor, hr_reviewed_at: now, hr_review_notes: input.notes ?? null });
    if (input.stage === 'chairwoman_approval') Object.assign(data, { hr_director_name: actor, hr_director_approved_at: now, hr_director_notes: input.notes ?? null });
    if (input.stage === 'issued') Object.assign(data, { chairwoman_name: actor, chairwoman_approved_at: now, chairwoman_notes: input.notes ?? null });
    if (input.stage === 'signed') Object.assign(data, { issued_by_name: actor, issued_at: now });
    if (input.stage === 'completed') Object.assign(data, { signed_at: now, signed_by_candidate: true, signed_by_company: true, signed_contract_url: input.signed_contract_url ?? row.signed_contract_url, completed_at: now });
    return prisma.$transaction(async (tx) => {
      const changed = await tx.employment_contracts.updateMany({ where: { id, status: row.status, deleted_at: null }, data: data as never });
      if (changed.count !== 1) throw new ConflictError('Another user changed this contract stage');
      const updated = await tx.employment_contracts.findUniqueOrThrow({ where: { id } });
      await tx.audit_logs.create({ data: { module: 'hire', action: 'updated', entity_type: 'employment_contract', entity_id: id, branch_id: row.branch_id, actor_name: actor, actor_role: req.user?.role || 'Staff', description: `Advanced contract ${row.contract_number} to ${input.stage}`, metadata: { from_status: row.status, to_status: input.stage, notes: input.notes ?? null } } });
      return serializeModelRow('employment_contracts', updated);
    });
  }
}

export const employmentContractService = new EmploymentContractService();
