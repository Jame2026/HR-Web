import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError, NotFoundError, ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { assetCategoriesFor, categoryFlag } from '../services/asset-category-policy.js';
import { itAssetService } from '../services/it-asset.service.js';

interface AssetRequest {
  id: string; branch_id: string; employee_id: string; employee_name: string; category_id: string; category_name: string;
  quantity: number; reason: string; status: 'pending' | 'fulfilled' | 'rejected' | 'cancelled';
  created_at: string; revision: string; decision_by?: string; decision_remark?: string; decided_at?: string;
}
const inputSchema = z.object({ category_id: z.string().min(1).max(100), quantity: z.number().int().min(1).max(100), reason: z.string().trim().min(1).max(2000) }).strict();
const decisionSchema = z.object({ expected_revision: z.uuid(), status: z.enum(['fulfilled', 'rejected', 'cancelled']), remark: z.string().trim().min(1).max(2000) }).strict();

export async function assetRequestOptions(req: Request, res: Response, next: NextFunction) {
  try {
    const employee = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null, status: 'active' } }) : null;
    const categories = employee?.branch_id ? await assetCategoriesFor(prisma, employee.branch_id) : [];
    res.json({ success: true, data: (categories ?? []).filter(category => category.status !== 'Inactive' && categoryFlag(category, 'allowRequest', 'Allow Request')).map(category => ({
      id: category.id, name: category.name, manageQuantity: categoryFlag(category, 'manageQuantity', 'Manage Quantity'),
    })) });
  } catch (error) { next(error); }
}

export async function assetRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const manager = req.query.scope === 'management';
    if (!z.object({ scope: z.literal('management').optional(), branchId: z.uuid().optional() }).strict().safeParse(req.query).success) throw new ValidationError('Invalid request filters');
    const access = manager ? await requireAssetManagement(req) : null;
    const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : access?.branchId;
    if (manager && (!branchId || !canAccessRecord(access!, { branchId }, { allowOwn: false }))) throw new ForbiddenError();
    if (!manager && req.query.branchId) throw new ValidationError('Personal request filters are not supported');
    if (req.method === 'GET') {
      const records = await prisma.it_asset_requests.findMany({ where: manager ? { branch_id: branchId! } : { employee_id: req.user?.employeeId || '00000000-0000-0000-0000-000000000000' } });
      const rows = records.map(row => JSON.parse(row.value!) as AssetRequest).filter(row => manager ? row.branch_id === branchId : !!req.user?.employeeId && row.employee_id === req.user.employeeId);
      res.json({ success: true, data: rows.sort((a, b) => b.created_at.localeCompare(a.created_at)) });
      return;
    }
    const input = inputSchema.parse(req.body);
    const data = await prisma.$transaction(async tx => {
      const employee = req.user?.employeeId ? await tx.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null, status: 'active' } }) : null;
      if (!employee?.branch_id) throw new ForbiddenError('An active employee and business unit are required');
      const categories = await assetCategoriesFor(tx, employee.branch_id);
      const category = categories?.find(item => item.id === input.category_id);
      if (!category || category.status === 'Inactive' || !categoryFlag(category, 'allowRequest', 'Allow Request')) throw new ForbiddenError('Requests are disabled for this category');
      if (input.quantity > 1 && !categoryFlag(category, 'manageQuantity', 'Manage Quantity')) throw new ValidationError('Request one asset for this category');
      const records = await tx.it_asset_requests.findMany({ where: { employee_id: employee.id } });
      if (records.some(record => { const row = JSON.parse(record.value!) as AssetRequest; return row.employee_id === employee.id && row.category_id === category.id && row.status === 'pending'; })) throw new ConflictError('You already have a pending request for this category');
      const row: AssetRequest = { id: randomUUID(), branch_id: employee.branch_id, employee_id: employee.id,
        employee_name: `${employee.last_name} ${employee.first_name}`, category_id: category.id, category_name: category.name,
        quantity: input.quantity, reason: input.reason, status: 'pending', created_at: new Date().toISOString(), revision: randomUUID() };
      await tx.it_asset_requests.create({ data: { id: row.id, branch_id: row.branch_id, employee_id: row.employee_id, value: JSON.stringify(row) } });
      return row;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    res.status(201).json({ success: true, data });
  } catch (error) { requestError(error, next); }
}

export async function decideAssetRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const id = z.uuid().parse(req.params.requestId);
    const input = decisionSchema.parse(req.body);
    const access = input.status !== 'cancelled' ? await requireAssetManagement(req) : null;
    const data = await prisma.$transaction(async tx => {
      const record = await tx.it_asset_requests.findUnique({ where: { id } });
      if (!record?.value) throw new NotFoundError('Asset request not found');
      const row = JSON.parse(record.value) as AssetRequest;
      if (input.status === 'cancelled' ? row.employee_id !== req.user?.employeeId : !canAccessRecord(access!, { branchId: row.branch_id }, { allowOwn: false })) throw new ForbiddenError();
      if (row.status !== 'pending' || row.revision !== input.expected_revision) throw new ConflictError('Request changed. Refresh and try again');
      if (input.status === 'fulfilled') {
        const employee = await tx.employees.findFirst({ where: { id: row.employee_id, branch_id: row.branch_id, deleted_at: null, status: 'active' } });
        if (!employee) throw new ConflictError('Employee is no longer active in this business unit');
        await itAssetService.fulfillCategoryRequest(tx, row, req.user?.email || req.user!.id, input.remark);
      }
      const updated: AssetRequest = { ...row, status: input.status, revision: randomUUID(), decision_by: req.user?.email || req.user!.id, decision_remark: input.remark, decided_at: new Date().toISOString() };
      const result = await tx.it_asset_requests.updateMany({ where: { id: record.id, value: record.value }, data: { value: JSON.stringify(updated) } });
      if (result.count !== 1) throw new ConflictError('Request changed. Refresh and try again');
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 });
    res.json({ success: true, data });
  } catch (error) { requestError(error, next); }
}
function requestError(error: unknown, next: NextFunction) {
  if (error instanceof z.ZodError) return next(new ValidationError('Invalid asset request', error.flatten()));
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return next(new ConflictError('Requests changed. Refresh and try again'));
  next(error);
}
