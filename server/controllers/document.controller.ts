import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { documentService } from '../services/document.service.js';
import { ValidationError } from '../utils/http-error.js';
const schema = z.object({ title: z.string().trim().min(1).max(500), category: z.string().nullable().optional(), subcategory: z.string().nullable().optional(), department: z.string().nullable().optional(), visibility: z.string().optional(), description: z.string().nullable().optional(), status: z.string().optional(), version: z.string().optional(), is_template: z.boolean().optional(), requires_acknowledgment: z.boolean().optional(), tags: z.array(z.string()).optional(), file_url: z.string().nullable().optional(), file_name: z.string().nullable().optional(), file_size: z.number().int().nonnegative().optional(), file_type: z.string().nullable().optional(), author_name: z.string().optional(), branch_id: z.string().uuid().nullable().optional(), created_by: z.string().optional() }).passthrough();
export const documentController = {
  create: async (req: Request, res: Response, next: NextFunction) => { try { const p=schema.safeParse(req.body); if(!p.success) throw new ValidationError('Invalid document',p.error.flatten()); res.status(201).json({success:true,data:await documentService.create(p.data)}); } catch(e){next(e);} },
  update: async (req: Request, res: Response, next: NextFunction) => { try { const p=schema.partial().safeParse(req.body); if(!p.success) throw new ValidationError('Invalid document update',p.error.flatten()); res.json({success:true,data:await documentService.update(req.params.id,p.data)}); } catch(e){next(e);} },
  remove: async (req: Request, res: Response, next: NextFunction) => { try { res.json({success:true,data:await documentService.remove(req.params.id,req.user?.id||'unknown')}); } catch(e){next(e);} },
};
