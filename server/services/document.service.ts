import { prisma } from '../config/database.js';
import { NotFoundError } from '../utils/http-error.js';

export class DocumentService {
  private normalize(data: Record<string, unknown>) {
    const allowed = new Set(['title','category','subcategory','description','file_name','file_type','version','status','visibility','author_name','tags','is_template','file_url','branch_id','requires_acknowledgment']);
    const clean = Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key)));
    if (typeof data.file_size === 'number') clean.file_size_kb = Math.ceil(data.file_size / 1024);
    return clean;
  }
  async create(data: Record<string, unknown>) { return prisma.documents.create({ data: this.normalize(data) as any }); }
  async update(id: string, data: Record<string, unknown>) {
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
