import { prisma } from '../config/database.js';
import { ConflictError, NotFoundError } from '../utils/http-error.js';

export class DocumentFolderService {
  create(input: { id: string; name: string; description: string | null; icon: string; color: string; bg: string; parent_id: string | null; branch_id: string | null }) {
    return prisma.document_folders.create({ data: { id: input.id, label: input.name, description: input.description, icon: input.icon, color: input.color, bg: input.bg, parent_id: input.parent_id, branch_id: input.branch_id } });
  }
  async update(id: string, input: { name: string; description: string | null; icon: string; color: string; bg: string; parent_id: string | null }) {
    const exists = await prisma.document_folders.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundError('Document folder not found');
    return prisma.document_folders.update({ where: { id }, data: { label: input.name, description: input.description, icon: input.icon, color: input.color, bg: input.bg, parent_id: input.parent_id } });
  }
  async remove(id: string) {
    const exists = await prisma.document_folders.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundError('Document folder not found');
    if (await prisma.document_folders.count({ where: { parent_id: id } })) throw new ConflictError('Folder contains subfolders');
    return prisma.document_folders.delete({ where: { id } });
  }
}
export const documentFolderService = new DocumentFolderService();
