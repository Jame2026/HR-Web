import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { documentService } from '../services/document.service.js';
import { getModuleAccess, assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
const documentFileTypes = ['pdf', 'docx', 'xlsx', 'pptx', 'jpg', 'png'] as const;
const schema = z.object({ title: z.string().trim().min(1).max(500), category: z.string().trim().min(1).max(128).nullable().optional(), subcategory: z.string().nullable().optional(), department: z.string().nullable().optional(), visibility: z.enum(['all', 'hr_only', 'managers']).optional(), description: z.string().nullable().optional(), status: z.string().optional(), version: z.string().optional(), is_template: z.boolean().optional(), requires_acknowledgment: z.boolean().optional(), tags: z.array(z.string()).optional(), file_url: z.string().nullable().optional(), file_name: z.string().nullable().optional(), file_size: z.number().int().nonnegative().optional(), file_type: z.preprocess((value) => typeof value === 'string' ? value.toLowerCase() : value, z.enum(documentFileTypes).nullable().optional()), author_name: z.string().optional(), branch_id: z.uuid().nullable().optional(), created_by: z.string().optional() }).loose();
const idSchema = z.uuid();
async function canManage(req: Request) {
  if (!req.user?.id) throw new ForbiddenError('Authentication required');
  const access = await getModuleAccess(req, 'documents');
  if (!access.global && !access.hasModule) throw new ForbiddenError('Document access required');
  return { access, canManage: await documentService.canManageDocuments(req.user.id, req.user.email) };
}
export const documentController = {
  list: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid document library scope');
      const { access, canManage: mayManage } = await canManage(req);
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = query.data.branchId || (access.global ? null : access.branchId);
      return res.json({ success: true, data: await documentService.listLibrary(branchId, mayManage) });
    } catch (error) { next(error); }
  },
  download: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid document ID');
      const { access, canManage: mayManage } = await canManage(req);
      const data = await documentService.incrementDownload(id.data, access.global ? null : access.branchId, mayManage);
      return res.json({ success: true, data });
    } catch (error) { next(error); }
  },
  create: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid document', z.flattenError(parsed.error));
      const { access, canManage: mayManage } = await canManage(req);
      if (!mayManage) throw new ForbiddenError('Document management permission required');
      assertRecordAccess(access, { branchId: parsed.data.branch_id ?? null }, { allowOwn: false });
      res.status(201).json({ success: true, data: await documentService.create(parsed.data) });
    } catch (error) { next(error); }
  },
  update: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const parsed = schema.partial().safeParse(req.body);
      if (!id.success || !parsed.success) throw new ValidationError('Invalid document update', parsed.success ? undefined : z.flattenError(parsed.error));
      const { access, canManage: mayManage } = await canManage(req);
      if (!mayManage) throw new ForbiddenError('Document management permission required');
      const branchId = await documentService.getBranchId(id.data);
      if (branchId === null && !access.global) throw new NotFoundError('Document not found');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      if (parsed.data.branch_id !== undefined) assertRecordAccess(access, { branchId: parsed.data.branch_id }, { allowOwn: false });
      res.json({ success: true, data: await documentService.update(id.data, parsed.data) });
    } catch (error) { next(error); }
  },
  remove: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid document ID');
      const { access, canManage: mayManage } = await canManage(req);
      if (!mayManage) throw new ForbiddenError('Document management permission required');
      const branchId = await documentService.getBranchId(id.data);
      if (branchId === null && !access.global) throw new NotFoundError('Document not found');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      res.json({ success: true, data: await documentService.remove(id.data, req.user?.id || 'unknown') });
    } catch (error) { next(error); }
  },
};
