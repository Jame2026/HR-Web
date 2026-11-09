import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { toolsService, ToolsService } from '../services/tools.service.js';
import { assertRecordAccess, getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

export class ToolsController extends BaseController {
  constructor(private service: ToolsService = toolsService) { super(); }
  private async check(req: Request, branchId: string | null) {
    const access = await getModuleAccess(req, 'tools');
    if (!access.hasModule && !access.global) throw new ForbiddenError('Tools access required');
    assertRecordAccess(access, { branchId }, { allowOwn: false });
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid tools branch filter');
      const access = await getModuleAccess(req, 'tools');
      if (!access.hasModule && !access.global) throw new ForbiddenError('Tools access required');
      const branchId = access.global ? query.data.branchId : access.branchId;
      if (!branchId) throw new ValidationError('A branch must be selected to load tools');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.getBranchData(branchId));
    } catch (error) { next(error); }
  };

  grant = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ employeeIds: z.array(z.string().uuid()).min(1).max(500) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid tool assignment');
      await this.check(req, await this.service.toolBranch((req.params.toolId as string)));
      return this.ok(res, await this.service.grant((req.params.toolId as string), body.data.employeeIds));
    } catch (error) { next(error); }
  };
  revoke = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.check(req, await this.service.assignmentBranch((req.params.assignmentId as string)));
      return this.ok(res, await this.service.revoke((req.params.assignmentId as string)));
    } catch (error) { next(error); }
  };
  setStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ status: z.enum(['active', 'inactive']) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid tool status');
      await this.check(req, await this.service.toolBranch((req.params.toolId as string)));
      return this.ok(res, await this.service.setStatus((req.params.toolId as string), body.data.status));
    } catch (error) { next(error); }
  };
}

export const toolsController = new ToolsController();
