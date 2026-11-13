import { prisma } from '../../../config/database.js';
import { assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import type { ModuleAccess } from '../../../services/module-access-policy.js';
import { cacheService } from '../../../services/cache.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

export interface JobInput {
  title?: string; department?: string | null; branch_id?: string | null; description?: string | null; location?: string | null;
  salary_min?: number | null; salary_max?: number | null; type?: string | null; closing_date?: string | null;
}
interface Actor { id: string; name: string; role: string }
const jobData = (input: JobInput) => ({
  title: input.title, department: input.department, branch_id: input.branch_id, description: input.description,
  location: input.location, salary_min: input.salary_min, salary_max: input.salary_max, type: input.type,
  closing_date: input.closing_date ? new Date(`${input.closing_date}T00:00:00.000Z`) : input.closing_date,
});
const audit = (actor: Actor, id: string, action: string, description: string, branchId: string | null) => ({
  module: 'hire', entity_type: 'job_posting', entity_id: id, action, description, branch_id: branchId,
  actor_name: actor.name, actor_role: actor.role,
});

export class RecruitmentJobService {
  list(branchId: string | null, status?: 'active' | 'closed') {
    return prisma.job_postings.findMany({ where: { deleted_at: null, ...(branchId ? { branch_id: branchId } : {}), ...(status ? { status } : {}) }, include: { branches: { select: { id: true, name: true } } }, orderBy: { posted_at: 'desc' } });
  }

  async create(input: JobInput, id: string, requestHash: string, actor: Actor, access: ModuleAccess) {
    const branchId = input.branch_id ?? null;
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (branchId && !await prisma.branches.findFirst({ where: { id: branchId, deleted_at: null }, select: { id: true } })) throw new ValidationError('Branch not found');
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      const existing = await tx.job_postings.findUnique({ where: { id }, select: { id: true, branch_id: true, deleted_at: true } });
      const entry = await tx.audit_logs.findFirst({ where: { entity_type: 'job_posting', entity_id: id, action: 'created' }, select: { metadata: true } });
      if (existing) {
        const metadata = entry?.metadata;
        if (existing.deleted_at || existing.branch_id !== branchId || !metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== requestHash || metadata.actor_id !== actor.id) throw new ConflictError('This Idempotency-Key was already used for another job request');
        return { id, created: false };
      }
      if (entry) throw new ConflictError('The job posting registered with this key was removed; use a new request');
      await tx.job_postings.create({ data: { ...jobData(input), id, title: input.title!, branch_id: branchId, status: 'active' } });
      await tx.audit_logs.create({ data: { ...audit(actor, id, 'created', 'Created job posting', branchId), metadata: { request_hash: requestHash, actor_id: actor.id } } });
      return { id, created: true };
    }, { timeout: 10000 });
    cacheService.invalidatePrefix('http:');
    return result;
  }

  async update(id: string, input: JobInput, access: ModuleAccess, actor: Actor) {
    const current = await prisma.job_postings.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true, salary_min: true, salary_max: true } });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });
    const currentMin = current.salary_min == null ? null : Number(current.salary_min);
    const currentMax = current.salary_max == null ? null : Number(current.salary_max);
    const min = input.salary_min === undefined ? currentMin : input.salary_min;
    const max = input.salary_max === undefined ? currentMax : input.salary_max;
    if (min !== null && max !== null && min > max) throw new ValidationError('Minimum salary cannot exceed maximum salary');
    const targetBranch = input.branch_id === undefined ? current.branch_id : input.branch_id;
    assertRecordAccess(access, { branchId: targetBranch }, { allowOwn: false });
    if (targetBranch && targetBranch !== current.branch_id && !await prisma.branches.findFirst({ where: { id: targetBranch, deleted_at: null }, select: { id: true } })) throw new ValidationError('Branch not found');
    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({ where: { id, deleted_at: null, branch_id: current.branch_id }, data: { ...jobData(input), branch_id: targetBranch } });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(actor, id, 'updated', 'Updated job posting', targetBranch) });
    });
    cacheService.invalidatePrefix('http:');
  }

  async setStatus(id: string, status: 'active' | 'closed', access: ModuleAccess, actor: Actor) {
    const current = await prisma.job_postings.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });
    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({ where: { id, deleted_at: null, branch_id: current.branch_id }, data: { status } });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(actor, id, 'updated', `Changed job status to ${status}`, current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
  }

  async delete(id: string, access: ModuleAccess, actor: Actor) {
    const current = await prisma.job_postings.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });
    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({ where: { id, deleted_at: null, branch_id: current.branch_id }, data: { deleted_at: new Date(), deleted_by: actor.name } });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(actor, id, 'deleted', 'Deleted job posting', current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
  }
}
export const recruitmentJobService = new RecruitmentJobService();
