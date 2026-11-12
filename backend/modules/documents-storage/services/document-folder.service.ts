import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';

export class DocumentFolderService {
  async getBranchId(id: string) {
    const folder = await prisma.document_folders.findUnique({ where: { id }, select: { branch_id: true } });
    return folder?.branch_id ?? null;
  }

  create(input: { id: string; name: string; description: string | null; icon: string; color: string; bg: string; parent_id: string | null; branch_id: string | null }) {
    return this.saveNewFolder(input);
  }

  private async saveNewFolder(input: { id: string; name: string; description: string | null; icon: string; color: string; bg: string; parent_id: string | null; branch_id: string | null }) {
    await this.assertParentScope(input.parent_id, input.branch_id);
    return prisma.document_folders.create({ data: { id: input.id, label: input.name, description: input.description, icon: input.icon, color: input.color, bg: input.bg, parent_id: input.parent_id, branch_id: input.branch_id } });
  }
  async update(id: string, input: { name: string; description: string | null; icon: string; color: string; bg: string; parent_id: string | null }) {
    const exists = await prisma.document_folders.findUnique({ where: { id }, select: { id: true, branch_id: true } });
    if (!exists) throw new NotFoundError('Document folder not found');
    await this.assertParentScope(input.parent_id, exists.branch_id, id);
    return prisma.document_folders.update({ where: { id }, data: { label: input.name, description: input.description, icon: input.icon, color: input.color, bg: input.bg, parent_id: input.parent_id } });
  }
  async remove(id: string) {
    const exists = await prisma.document_folders.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundError('Document folder not found');
    if (await prisma.document_folders.count({ where: { parent_id: id } })) throw new ConflictError('Folder contains subfolders');
    if (await prisma.documents.count({ where: { category: id } })) throw new ConflictError('Folder contains documents');
    return prisma.document_folders.delete({ where: { id } });
  }

  private async assertParentScope(parentId: string | null, branchId: string | null, folderId?: string) {
    if (!parentId) return;
    const visited = new Set<string>();
    let currentId: string | null = parentId;
    while (currentId) {
      if (currentId === folderId) throw new ConflictError('Folder cannot be nested inside itself or a descendant');
      if (visited.has(currentId)) throw new ConflictError('Folder hierarchy contains a cycle');
      visited.add(currentId);

      const parent: { branch_id: string | null; parent_id: string | null } | null = await prisma.document_folders.findUnique({
        where: { id: currentId },
        select: { branch_id: true, parent_id: true },
      });
      if (!parent) throw new NotFoundError('Parent folder not found');
      if (parent.branch_id && parent.branch_id !== branchId) {
        throw new ForbiddenError('Parent folder belongs to a different branch');
      }
      currentId = parent.parent_id;
    }
  }
}
export const documentFolderService = new DocumentFolderService();
