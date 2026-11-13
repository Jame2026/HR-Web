import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { itTicketService, ItTicketService } from '../services/it-ticket.service.js';
import { assertRecordAccess, getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const uuid = z.uuid();
export class ItTicketController extends BaseController {
  constructor(private readonly service: ItTicketService = itTicketService) { super(); }
  private async check(req: Request, branchId: string | null) {
    const access = await getModuleAccess(req, 'it_management');
    if (!access.hasModule && !access.global) throw new ForbiddenError('IT management access required');
    assertRecordAccess(access, { branchId }, { allowOwn: false });
  }
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ title: z.string().trim().min(1).max(500), requester_name: z.string().trim().min(1).max(300), priority: z.enum(['low', 'medium', 'high', 'critical']), category: z.string().max(120), description: z.string().max(4000).nullable().optional(), branch_id: uuid.nullable() }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid IT ticket');
      await this.check(req, body.data.branch_id);
      return this.created(res, await this.service.create(body.data));
    } catch (error) { next(error); }
  };
  setStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      const body = z.object({ status: z.enum(['open', 'in_progress', 'resolved', 'closed']) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid IT ticket update');
      await this.check(req, await this.service.branchOf(id.data));
      return this.ok(res, await this.service.setStatus(id.data, body.data.status));
    } catch (error) { next(error); }
  };
  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success || !req.user?.id) throw new ValidationError('Invalid IT ticket ID');
      await this.check(req, await this.service.branchOf(id.data));
      return this.ok(res, await this.service.remove(id.data, req.user.id));
    } catch (error) { next(error); }
  };
}
export const itTicketController = new ItTicketController();
