import { prisma } from '../../../config/database.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';

export class DocumentService {
  async getBranchId(id: string) {
    const document = await prisma.documents.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
    return document?.branch_id ?? null;
  }

  async canManageDocuments(userId: string, email?: string) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { name: true, is_admin: true } } },
      orderBy: { updated_at: 'desc' },
    });
    const name = assignment?.app_roles?.name || 'Staff';
    return Boolean(assignment?.app_roles?.is_admin || /branch\s*admin/i.test(name) || !/^(employee|staff|chairman)$/i.test(name));
  }

  async listLibrary(branchId: string | null, canManage: boolean) {
    const branchFilter = branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {};
    const [documents, folders] = await Promise.all([
      prisma.documents.findMany({
        where: { deleted_at: null, ...branchFilter, ...(canManage ? {} : { visibility: 'all' }) },
        orderBy: { created_at: 'desc' },
      }),
      prisma.document_folders.findMany({ where: branchFilter, orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }] }),
    ]);
    return { documents, folders };
  }

  async incrementDownload(id: string, branchId: string | null, canManage: boolean) {
    const where = {
      id,
      deleted_at: null,
      ...(branchId ? { OR: [{ branch_id: null }, { branch_id: branchId }] } : {}),
      ...(canManage ? {} : { visibility: 'all' }),
    };
    const updated = await prisma.documents.updateMany({ where, data: { download_count: { increment: 1 } } });
    if (!updated.count) throw new NotFoundError('Document not found');
    const document = await prisma.documents.findUniqueOrThrow({ where: { id }, select: { id: true, download_count: true } });
    return document;
  }

  private normalize(data: Record<string, unknown>) {
    const allowed = new Set(['title','category','subcategory','description','file_name','file_type','version','status','visibility','author_name','tags','is_template','file_url','branch_id','requires_acknowledgment']);
    const clean = Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key)));
    if (typeof data.file_size === 'number') clean.file_size_kb = Math.ceil(data.file_size / 1024);
    if (typeof clean.file_type === 'string') clean.file_type = clean.file_type.toLowerCase();
    return clean;
  }
  private async assertCategoryFolder(category: unknown, branchId: unknown) {
    if (category == null) return;
    if (typeof category !== 'string') throw new ValidationError('Document category must reference an available folder');
    const branchScope = typeof branchId === 'string'
      ? { OR: [{ branch_id: null }, { branch_id: branchId }] }
      : { branch_id: null };
    const folder = await prisma.document_folders.findFirst({
      where: { id: category, ...branchScope },
      select: { id: true },
    });
    if (!folder) throw new ValidationError('Document category must reference an available folder');
  }

  async create(data: Record<string, unknown>) {
    await this.assertCategoryFolder(data.category, data.branch_id);
    return prisma.documents.create({ data: this.normalize(data) as any });
  }
  async update(id: string, data: Record<string, unknown>) {
    if (data.category !== undefined) {
      const existing = await prisma.documents.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
      if (!existing) throw new NotFoundError('Document not found');
      await this.assertCategoryFolder(data.category, data.branch_id ?? existing.branch_id);
    }
    const clean = this.normalize(data);
    if (data.deleted_at) clean.deleted_at = data.deleted_at;
    if (data.deleted_by) clean.deleted_by = data.deleted_by;
    const result = await prisma.documents.updateMany({ where: { id, deleted_at: null }, data: { ...clean, updated_at: new Date() } as any });
    if (!result.count) throw new NotFoundError('Document not found');
    return prisma.documents.findUniqueOrThrow({ where: { id } });
  }
  async remove(id: string, actor: string) { return this.update(id, { deleted_at: new Date(), deleted_by: actor }); }
}
export const documentService = new DocumentService();
