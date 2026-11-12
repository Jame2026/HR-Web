import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getModuleAccess, assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import { documentFolderService } from '../services/document-folder.service.js';
import { documentService } from '../services/document.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const idSchema = z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/);
const payloadSchema = z.object({ name: z.string().trim().min(1).max(200), description: z.string().max(2000).nullable(), icon: z.string().max(100), color: z.string().max(100), bg: z.string().max(100), parent_id: z.string().max(128).nullable() }).strict();

async function requireDocumentManager(req: Request) {
  if (!req.user?.id) throw new ForbiddenError('Authentication required');
  const access = await getModuleAccess(req, 'documents');
  if (!access.global && !access.hasModule) throw new ForbiddenError('Document access required');
  if (!await documentService.canManageDocuments(req.user.id, req.user.email)) {
    throw new ForbiddenError('Document management permission required');
  }
  return access;
}

export class DocumentFolderController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const body = z.object({ id: idSchema, ...payloadSchema.shape, branch_id: z.string().uuid().nullable() }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid document folder', body.error.flatten());
      const access = await requireDocumentManager(req);
      assertRecordAccess(access, { branchId: body.data.branch_id }, { allowOwn: false });
      res.status(201).json({ success: true, data: await documentFolderService.create(body.data) });
    } catch (error) { next(error); }
  }
  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = idSchema.safeParse(req.params.id); const body = payloadSchema.safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid document folder update');
      const access = await requireDocumentManager(req);
      assertRecordAccess(access, { branchId: await documentFolderService.getBranchId(id.data) }, { allowOwn: false });
      res.json({ success: true, data: await documentFolderService.update(id.data, body.data) });
    } catch (error) { next(error); }
  }
  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const id = idSchema.safeParse(req.params.id); if (!id.success) throw new ValidationError('Invalid folder ID');
      const access = await requireDocumentManager(req);
      assertRecordAccess(access, { branchId: await documentFolderService.getBranchId(id.data) }, { allowOwn: false });
      res.json({ success: true, data: await documentFolderService.remove(id.data) });
    } catch (error) { next(error); }
  }
}
export const documentFolderController = new DocumentFolderController();
