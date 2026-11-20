import type { Request, Response, NextFunction } from 'express';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itAssetService } from '../services/it-asset.service.js';
import { ForbiddenError } from '../../../../utils/http-error.js';
import { z } from 'zod';

export class ItAssetController {
  async assignAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const input = z.object({ asset_id: z.uuid(), employee_id: z.uuid(), date: z.iso.date().optional(), remark: z.string().trim().max(2000).optional() }).strict().safeParse(req.body);
      if (!input.success) return res.status(400).json({ success: false, message: 'Invalid asset assignment request' });
      const access = await requireAssetManagement(req);
      const { asset_id, employee_id, ...record } = input.data;
      const current = await itAssetService.getScope(asset_id);
      const employeeBranchId = await itAssetService.getEmployeeBranchId(employee_id);
      if (!canAccessRecord(access, { branchId: current.branchId }) || !canAccessRecord(access, { branchId: employeeBranchId })) throw new ForbiddenError();
      itAssetService.assertAssignmentBranch(current.branchId, employeeBranchId);
      res.json({ success: true, data: await itAssetService.update(asset_id, { employee_id, status: 'active' }, req.user?.email || req.user!.id, current.branchId, false, undefined, record) });
    } catch (error) { next(error); }
  }
  async mine(req: Request, res: Response, next: NextFunction) {
    try {
      if (!z.object({}).strict().safeParse(req.query).success) return res.status(400).json({ success: false, message: 'Personal asset filters are not supported' });
      res.json({ success: true, data: await itAssetService.listMine(req.user?.employeeId) });
    } catch (error) { next(error); }
  }
  async assignByTags(req: Request, res: Response, next: NextFunction) {
    try {
      const input = z.object({ employee_id: z.uuid(), asset_tags: z.array(z.string().trim().min(1).max(100)).min(1).max(100) }).strict().safeParse(req.body);
      if (!input.success) return res.status(400).json({ success: false, message: 'Invalid asset assignment request' });
      const access = await requireAssetManagement(req);
      const employeeBranchId = await itAssetService.getEmployeeBranchId(input.data.employee_id);
      if (!canAccessRecord(access, { branchId: employeeBranchId })) throw new ForbiddenError();
      return res.json({ success: true, data: await itAssetService.assignByTags(input.data.employee_id, input.data.asset_tags, employeeBranchId, req.user?.email || req.user!.id) });
    } catch (error) { next(error); }
  }
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const access = await requireAssetManagement(req);
      if (!canAccessRecord(access, { branchId: req.body.branch_id })) throw new ForbiddenError();
      if (req.body.employee_id) {
        const employeeBranchId = await itAssetService.getEmployeeBranchId(req.body.employee_id);
        if (!canAccessRecord(access, { branchId: employeeBranchId })) throw new ForbiddenError();
        itAssetService.assertAssignmentBranch(req.body.branch_id ?? null, employeeBranchId);
      }
      res.status(201).json({ success: true, data: await itAssetService.create(req.body, req.user?.email || req.user!.id) });
    } catch (error) { next(error); }
  }
  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const access = await requireAssetManagement(req);
      const current = await itAssetService.getScope((req.params.id as string));
      const nextBranchId = Object.hasOwn(req.body, 'branch_id') ? req.body.branch_id : current.branchId;
      const nextEmployeeId = Object.hasOwn(req.body, 'employee_id') ? req.body.employee_id : current.employeeId;
      if (!canAccessRecord(access, { branchId: current.branchId }) || !canAccessRecord(access, { branchId: nextBranchId ?? null })) throw new ForbiddenError();
      if (nextEmployeeId) {
        const employeeBranchId = await itAssetService.getEmployeeBranchId(nextEmployeeId);
        if (!canAccessRecord(access, { branchId: employeeBranchId })) throw new ForbiddenError();
        itAssetService.assertAssignmentBranch(nextBranchId ?? null, employeeBranchId);
      }
      res.json({ success: true, data: await itAssetService.update((req.params.id as string), req.body, req.user?.email || req.user!.id, current.branchId) });
    } catch (error) { next(error); }
  }
  async returnAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const input = z.object({ expected_employee_id: z.uuid(), expected_assignment_id: z.uuid().optional(), date: z.iso.date().optional(), remark: z.string().trim().max(2000).optional() }).strict().safeParse(req.body);
      if (!input.success) return res.status(400).json({ success: false, message: 'Expected employee is required to return an asset' });
      const id = req.params.id as string;
      const access = await requireAssetManagement(req);
      const current = await itAssetService.getScope(id);
      if (!canAccessRecord(access, { branchId: current.branchId })) throw new ForbiddenError();
      const { expected_employee_id, ...record } = input.data;
      res.json({ success: true, data: await itAssetService.returnAsset(id, req.user?.email || req.user!.id, current.branchId, expected_employee_id, record) });
    } catch (error) { next(error); }
  }
  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const access = await requireAssetManagement(req);
      const current = await itAssetService.getScope((req.params.id as string));
      if (!canAccessRecord(access, { branchId: current.branchId })) throw new ForbiddenError();
      res.json({ success: true, data: await itAssetService.remove((req.params.id as string), req.user?.email || req.user!.id, current.branchId) });
    } catch (error) { next(error); }
  }
}
export const itAssetController = new ItAssetController();
