import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';

export interface TemplateActor { userId: string; email?: string; employeeId?: string }
export class RecruitmentTemplateService {
  async actor(user: TemplateActor) {
    const [assignment, employee] = await Promise.all([
      prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: user.userId }, ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])] }, select: { app_roles: { select: { is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' } }),
      user.employeeId ? prisma.employees.findFirst({ where: { id: user.employeeId, deleted_at: null }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null,
    ]);
    const role = assignment?.app_roles;
    const name = employee?.display_name || employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim();
    return { name: name || user.email || null, canManage: Boolean(role && (role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('hire'))) };
  }
  list() { return prisma.job_description_templates.findMany({ orderBy: { title: 'asc' } }); }
  async create(input: Prisma.job_description_templatesUncheckedCreateInput) {
    try { return await prisma.job_description_templates.create({ data: input }); }
    catch (error) { this.rethrowUnique(error); }
  }
  async update(id: string, input: Prisma.job_description_templatesUpdateInput) {
    if (!await prisma.job_description_templates.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Template not found');
    try { return await prisma.job_description_templates.update({ where: { id }, data: { ...input, updated_at: new Date() } }); }
    catch (error) { this.rethrowUnique(error); }
  }
  async delete(id: string) {
    const existing = await prisma.job_description_templates.findUnique({ where: { id }, select: { id: true, _count: { select: { hiring_requests: true } } } });
    if (!existing) throw new NotFoundError('Template not found');
    if (existing._count.hiring_requests > 0) throw new ConflictError('Template is used by hiring requests and cannot be deleted');
    await prisma.job_description_templates.delete({ where: { id } });
  }
  private rethrowUnique(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictError('A template with this title and department already exists');
    throw error;
  }
}
export const recruitmentTemplateService = new RecruitmentTemplateService();
