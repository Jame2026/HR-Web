import type { Request, Response, NextFunction } from 'express';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { itAssetService } from '../services/it-asset.service.js';
import { ForbiddenError } from '../utils/http-error.js';
import { prisma } from '../config/database.js';

export class ItAssetController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const access = await getModuleAccess(req, 'it-management');
      if (!canAccessRecord(access, { branchId: req.body.branch_id })) throw new ForbiddenError();
      res.status(201).json({ success: true, data: await itAssetService.create(req.body) });
    } catch (error) { next(error); }
  }
  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const current = await prisma.it_assets.findFirst({ where: { id: req.params.id, deleted_at: null }, select: { branch_id: true } });
      if (!current) return res.status(404).json({ success: false, message: 'IT asset not found' });
      const access = await getModuleAccess(req, 'it-management');
      if (!canAccessRecord(access, { branchId: current.branch_id }) || !canAccessRecord(access, { branchId: req.body.branch_id ?? current.branch_id })) throw new ForbiddenError();
      res.json({ success: true, data: await itAssetService.update(req.params.id, req.body) });
    } catch (error) { next(error); }
  }
  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const current = await prisma.it_assets.findFirst({ where: { id: req.params.id, deleted_at: null }, select: { branch_id: true } });
      if (!current) return res.status(404).json({ success: false, message: 'IT asset not found' });
      const access = await getModuleAccess(req, 'it-management');
      if (!canAccessRecord(access, { branchId: current.branch_id })) throw new ForbiddenError();
      res.json({ success: true, data: await itAssetService.remove(req.params.id, req.user?.email || req.user!.id) });
    } catch (error) { next(error); }
  }
}
export const itAssetController = new ItAssetController();
