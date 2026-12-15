import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';

export interface TemplateActor { userId: string; email?: string; employeeId?: string }
export interface TemplateAudit { name: string; role: string }

function audit(tx: Prisma.TransactionClient, id: string, action: string, description: string, actor: TemplateAudit) {
  return tx.audit_logs.create({ data: { module: 'hire', entity_type: 'job_description_template', entity_id: id, action, description, actor_name: actor.name, actor_role: actor.role } });
}
export class RecruitmentTemplateService {
  async actor(user: TemplateActor) {
    const [assignment, employee] = await Promise.all([
      prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: user.userId }, ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])] }, select: { app_roles: { select: { is_admin: true, allowed_modules: true, hiring_requests_branch_approve: true, hiring_requests_hr_review: true, hiring_requests_hr_admin_approve: true, hiring_requests_chairman_approve: true } } }, orderBy: { updated_at: 'desc' } }),
      user.employeeId ? prisma.employees.findFirst({ where: { id: user.employeeId, deleted_at: null }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null,
    ]);
    const role = assignment?.app_roles;
    const name = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim();
    const canManage = Boolean(role && (role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('hire')));
    const canView = canManage || Boolean(role && (role.hiring_requests_branch_approve || role.hiring_requests_hr_review || role.hiring_requests_hr_admin_approve || role.hiring_requests_chairman_approve));
    return { name: name || user.email || null, canManage, canView };
  }
  list() { return prisma.job_description_templates.findMany({ orderBy: { title: 'asc' } }); }
  async create(input: Prisma.job_description_templatesUncheckedCreateInput, actor: TemplateAudit) {
    try {
      return await prisma.$transaction(async (tx) => {
        const row = await tx.job_description_templates.create({ data: input });
        await audit(tx, row.id, 'created', `Created job description template ${row.title}`, actor);
        return row;
      });
    }
    catch (error) { this.rethrowUnique(error); }
  }
  async update(id: string, input: Prisma.job_description_templatesUpdateInput, actor: TemplateAudit) {
    if (!await prisma.job_description_templates.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Template not found');
    try {
      return await prisma.$transaction(async (tx) => {
        const row = await tx.job_description_templates.update({ where: { id }, data: { ...input, updated_at: new Date() } });
        await audit(tx, id, 'updated', `Updated job description template ${row.title}`, actor);
        return row;
      });
    }
    catch (error) { this.rethrowUnique(error); }
  }
  async delete(id: string, actor: TemplateAudit) {
    const existing = await prisma.job_description_templates.findUnique({ where: { id }, select: { id: true, _count: { select: { hiring_requests: true } } } });
    if (!existing) throw new NotFoundError('Template not found');
    if (existing._count.hiring_requests > 0) throw new ConflictError('Template is used by hiring requests and cannot be deleted');
    await prisma.$transaction([
      prisma.job_description_templates.delete({ where: { id } }),
      prisma.audit_logs.create({ data: { module: 'hire', entity_type: 'job_description_template', entity_id: id, action: 'deleted', description: 'Deleted job description template', actor_name: actor.name, actor_role: actor.role } }),
    ]);
  }
  private rethrowUnique(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictError('A template with this title and department already exists');
    throw error;
  }
}
export const recruitmentTemplateService = new RecruitmentTemplateService();
