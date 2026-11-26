import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError, NotFoundError, ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../services/it-asset-access.js';
import { assetCategoriesFor, categoryFlag } from '../services/asset-category-policy.js';
import { assetCategoryId } from '../services/asset-category-membership.js';
import { activeAssetApprover } from '../services/asset-approval-settings.js';
import { itAssetService } from '../services/it-asset.service.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';

type Tx = Prisma.TransactionClient;
type Status = 'pending_bu' | 'pending_finance' | 'approved' | 'purchased' | 'received' | 'in_repair' | 'completed' | 'rejected' | 'cancelled';
interface History { action: string; actor_id: string; actor_name: string; at: string; remark: string }
export interface AssetWorkflowRequest {
  id: string; kind: 'purchase' | 'repair'; branch_id: string; employee_id: string; created_by: string; created_by_name: string;
  category_id: string; category_name: string; asset_id?: string; asset_name?: string; asset_tag?: string | null;
  quantity: number; reason: string; estimated_cost: number; currency: string; required_date: string | null;
  attachments: Array<{ name: string; url: string }>; status: Status; revision: string; created_at: string;
  bu_user_id: string; bu_name: string; finance_user_id: string; finance_name: string;
  history: History[]; inventory_ids?: string[]; actual_cost?: number;
}
const attachment = z.object({ name: z.string().trim().min(1).max(255), url: z.url().refine(url => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS attachment URL') }).strict();
const inputSchema = z.object({
  kind: z.enum(['purchase', 'repair']), branch_id: z.uuid(), category_id: z.string().min(1).max(100).optional(), asset_id: z.uuid().optional(),
  quantity: z.number().int().min(1).max(100), reason: z.string().trim().min(1).max(2000), estimated_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01),
  currency: z.string().trim().regex(/^[A-Z]{3}$/), required_date: z.iso.date().nullable(), attachments: z.array(attachment).max(10).default([]),
}).strict();
const decisionSchema = z.object({
  expected_revision: z.uuid(), action: z.enum(['approve', 'reject', 'cancel', 'mark_purchased', 'receive', 'start_repair', 'complete_repair']),
  remark: z.string().trim().min(1).max(2000), actual_cost: z.number().min(0).max(9999999999.99).multipleOf(0.01).optional(),
  assets: z.array(itAssetSchema.omit({ branch_id: true, employee_id: true, quantity: true, status: true }).extend({
    price: z.number().min(0).max(9999999999.99).multipleOf(0.01), price_currency: z.string().regex(/^[A-Z]{3}$/),
    condition: z.string().trim().min(1).max(100), site: z.string().trim().min(1).max(255),
  })).min(1).max(100).optional(),
  condition: z.string().trim().min(1).max(100).optional(),
}).strict();

async function alert(tx: Tx, row: AssetWorkflowRequest, users: string[], title: string, message: string) {
  for (const userId of new Set(users)) await tx.notifications.create({ data: {
    title: `Asset request: ${title}`, message, type: 'info', source: 'system', entity_id: row.id, recipient_user_id: userId, branch_id: row.branch_id,
  } });
}
function view(row: AssetWorkflowRequest, userId: string, manager: boolean) {
  const next = row.status === 'pending_bu' ? row.bu_user_id : row.status === 'pending_finance' ? row.finance_user_id : null;
  const canApprove = next === userId && row.created_by !== userId;
  return { ...row, actions: [
    ...(canApprove ? ['approve', 'reject'] : []),
    ...(manager && row.created_by === userId && ['pending_bu', 'pending_finance', 'approved'].includes(row.status) ? ['cancel'] : []),
    ...(manager && row.kind === 'purchase' && row.status === 'approved' ? ['mark_purchased'] : []),
    ...(manager && row.kind === 'purchase' && row.status === 'purchased' ? ['receive'] : []),
    ...(manager && row.kind === 'repair' && row.status === 'approved' ? ['start_repair'] : []),
    ...(manager && row.kind === 'repair' && row.status === 'in_repair' ? ['complete_repair'] : []),
  ] };
}

export async function assetRequestOptions(req: Request, res: Response, next: NextFunction) {
  try {
    const { branchId } = z.object({ branchId: z.uuid() }).strict().parse(req.query);
    const access = await requireAssetManagement(req);
    if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
    const categories = await assetCategoriesFor(prisma, branchId);
    const settings = await prisma.it_asset_approval_settings.findUnique({ where: { branch_id: branchId } });
    res.json({ success: true, data: { configured: !!settings, categories: (categories ?? []).filter(category => category.status !== 'Inactive' && categoryFlag(category, 'allowRequest', 'Allow Request')).map(category => ({
      id: category.id, name: category.name, manageQuantity: categoryFlag(category, 'manageQuantity', 'Manage Quantity'),
    })) } });
  } catch (error) { requestError(error, next); }
}

export async function assetRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const query = z.object({ scope: z.enum(['management', 'approvals']).optional(), branchId: z.uuid().optional() }).strict().parse(req.query);
    const access = await getAssetAccess(req);
    if (access.employeeOnly) throw new ForbiddenError('Employees have view-only asset access');
    const manager = !access.employeeOnly && access.hasModule;
    if (req.method === 'GET') {
      if (query.scope === 'management' && (!manager || !query.branchId || !canAccessRecord(access, { branchId: query.branchId }, { allowOwn: false }))) throw new ForbiddenError();
      const records = await prisma.it_asset_requests.findMany({ where: query.scope === 'management' ? { branch_id: query.branchId! } : { OR: [
        { employee_id: req.user?.employeeId || '00000000-0000-0000-0000-000000000000' }, { value: { contains: req.user!.id } },
      ] } });
      const rows = records.map(record => JSON.parse(record.value) as AssetWorkflowRequest).filter(row => query.scope === 'management' || row.created_by === req.user!.id || row.bu_user_id === req.user!.id || row.finance_user_id === req.user!.id);
      const permitted = rows.map(row => view(row, req.user!.id, manager && canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false })));
      res.json({ success: true, data: permitted.sort((a, b) => b.created_at.localeCompare(a.created_at)) });
      return;
    }
    await requireAssetManagement(req);
    const input = inputSchema.parse(req.body);
    if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false })) throw new ForbiddenError();
    const data = await prisma.$transaction(async tx => {
      const employee = req.user?.employeeId ? await tx.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null, status: 'active' } }) : null;
      if (!employee) throw new ForbiddenError('An active linked employee profile is required to submit requests');
      const branch = await tx.branches.findFirst({ where: { id: input.branch_id, deleted_at: null, status: 'active' } });
      if (!branch) throw new ValidationError('Select an active business unit');
      const config = await tx.it_asset_approval_settings.findUnique({ where: { branch_id: input.branch_id } });
      if (!config) throw new ValidationError('Configure BU and Finance approvers for this business unit before submitting');
      if (config.bu_user_id === config.finance_user_id || [config.bu_user_id, config.finance_user_id].includes(req.user!.id)) throw new ForbiddenError('Requesters cannot approve their own requests; configure independent BU and Finance approvers');
      const bu = await activeAssetApprover(tx, config.bu_user_id), finance = await activeAssetApprover(tx, config.finance_user_id);
      const categories = await assetCategoriesFor(tx, input.branch_id);
      let categoryId = input.category_id;
      let asset: { id: string; name: string; asset_tag: string | null } | null = null;
      if (input.kind === 'repair') {
        if (!input.asset_id || input.quantity !== 1) throw new ValidationError('Select one existing asset for repair');
        const current = await tx.it_assets.findFirst({ where: { id: input.asset_id, branch_id: input.branch_id, deleted_at: null } });
        if (!current || ['retired', 'maintenance'].includes(current.status)) throw new ValidationError('Select an existing asset that is not retired or already under repair in this business unit');
        categoryId = assetCategoryId(current, categories ?? []);
        asset = current;
        const open = await tx.it_asset_requests.findMany({ where: { branch_id: input.branch_id } });
        if (open.some(item => { const row = JSON.parse(item.value); return row.kind === 'repair' && row.asset_id === current.id && !['completed', 'cancelled', 'rejected'].includes(row.status); })) throw new ConflictError('This asset already has an open repair request');
      } else if (input.asset_id) throw new ValidationError('Purchase requests cannot reference an existing asset');
      const category = categories?.find(item => item.id === categoryId);
      if (!category || category.status === 'Inactive' || !categoryFlag(category, 'allowRequest', 'Allow Request')) throw new ValidationError('Requests are disabled for this category');
      if (input.quantity > 1 && !categoryFlag(category, 'manageQuantity', 'Manage Quantity')) throw new ValidationError('Request one unit for this category');
      const row: AssetWorkflowRequest = {
        id: randomUUID(), kind: input.kind, branch_id: input.branch_id, employee_id: employee.id, created_by: req.user!.id,
        created_by_name: `${employee.last_name} ${employee.first_name}`, category_id: category.id, category_name: category.name,
        ...(asset ? { asset_id: asset.id, asset_name: asset.name, asset_tag: asset.asset_tag } : {}),
        quantity: input.quantity, reason: input.reason, estimated_cost: input.estimated_cost, currency: input.currency,
        required_date: input.required_date, attachments: input.attachments, status: 'pending_bu', revision: randomUUID(), created_at: new Date().toISOString(),
        bu_user_id: bu.id, bu_name: bu.name, finance_user_id: finance.id, finance_name: finance.name,
        history: [{ action: 'submitted', actor_id: req.user!.id, actor_name: req.user?.email || req.user!.id, at: new Date().toISOString(), remark: input.reason }],
      };
      await tx.it_asset_requests.create({ data: { id: row.id, branch_id: row.branch_id, employee_id: row.employee_id, value: JSON.stringify(row) } });
      await alert(tx, row, [bu.id], 'BU approval required', `${row.created_by_name} submitted a ${row.kind} request for ${row.quantity} ${row.category_name}.`);
      return view(row, req.user!.id, true);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 });
    res.status(201).json({ success: true, data });
  } catch (error) { requestError(error, next); }
}

export async function decideAssetRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const id = z.uuid().parse(req.params.requestId), input = decisionSchema.parse(req.body);
    const access = await getAssetAccess(req);
    if (access.employeeOnly) throw new ForbiddenError('Employees have view-only asset access');
    const data = await prisma.$transaction(async tx => {
      const record = await tx.it_asset_requests.findUnique({ where: { id } });
      if (!record) throw new NotFoundError('Asset request not found');
      const row = JSON.parse(record.value) as AssetWorkflowRequest;
      const manager = access.hasModule && canAccessRecord(access, { branchId: row.branch_id }, { allowOwn: false });
      if (!row.kind) throw new ValidationError('Legacy stock requests are read-only; create a purchase or repair request');
      if (row.revision !== input.expected_revision) throw new ConflictError('Request changed. Refresh and try again');
      const actions = view(row, req.user!.id, manager).actions;
      if (!actions.includes(input.action)) throw new ForbiddenError('This action is not permitted at the current approval stage');
      const updated = { ...row, history: [...row.history] };
      const at = new Date().toISOString();
      const actor = req.user?.email || req.user!.id;
      if (input.action === 'approve' || input.action === 'reject') {
        await activeAssetApprover(tx, req.user!.id);
        if (row.created_by === req.user!.id || row.bu_user_id === row.finance_user_id) throw new ForbiddenError('Self-approval is not allowed');
        updated.status = input.action === 'reject' ? 'rejected' : row.status === 'pending_bu' ? 'pending_finance' : 'approved';
        updated.history.push({ action: `${row.status === 'pending_bu' ? 'bu' : 'finance'}_${input.action}`, actor_id: req.user!.id, actor_name: actor, at, remark: input.remark });
        if (updated.status === 'pending_finance') {
          await activeAssetApprover(tx, row.finance_user_id);
          await alert(tx, row, [row.finance_user_id], 'Finance approval required', `BU approved the ${row.kind} request for ${row.category_name}. Budget: ${row.currency} ${row.estimated_cost}.`);
        }
      } else {
        if (input.action === 'cancel') updated.status = 'cancelled';
        if (input.action === 'mark_purchased') updated.status = 'purchased';
        if (input.action === 'receive') {
          if (!input.assets || input.assets.length !== row.quantity) throw new ValidationError(`Provide inventory details for all ${row.quantity} units`);
          const total = input.assets.reduce((sum, item) => sum + Number(item.price ?? 0), 0);
          if (total > row.estimated_cost + 0.001) throw new ValidationError('Received cost exceeds the approved budget; submit a new request for budget changes');
          const categories = await assetCategoriesFor(tx, row.branch_id);
          const category = categories?.find(item => item.id === row.category_id);
          if (!category || category.status === 'Inactive') throw new ConflictError('The purchase category is no longer active');
          for (const item of input.assets) if (item.price_currency !== row.currency) throw new ValidationError('Inventory currency must match the approved request');
          updated.inventory_ids = await itAssetService.receiveApprovedPurchase(tx, row.branch_id, category.name, input.assets, actor);
          updated.actual_cost = total; updated.status = 'received';
        }
        if (input.action === 'start_repair' || input.action === 'complete_repair') {
          if (!row.asset_id) throw new ValidationError('Repair asset is missing');
          if (input.action === 'complete_repair' && (input.actual_cost === undefined || !input.condition)) throw new ValidationError('Actual repair cost and condition are required');
          if (input.actual_cost !== undefined && input.actual_cost > row.estimated_cost) throw new ValidationError('Repair cost exceeds the approved budget');
          await itAssetService.changeRepairState(tx, row.asset_id, row.branch_id, input.action === 'start_repair', actor, input.condition);
          updated.status = input.action === 'start_repair' ? 'in_repair' : 'completed';
          if (input.actual_cost !== undefined) updated.actual_cost = input.actual_cost;
        }
        updated.history.push({ action: input.action, actor_id: req.user!.id, actor_name: actor, at, remark: input.remark });
      }
      updated.revision = randomUUID();
      const saved = await tx.it_asset_requests.updateMany({ where: { id, value: record.value }, data: { value: JSON.stringify(updated) } });
      if (saved.count !== 1) throw new ConflictError('Request changed. Refresh and try again');
      await alert(tx, updated, [row.created_by], updated.status.replace(/_/g, ' '), `${row.kind} request for ${row.category_name}: ${input.remark}`);
      if (['cancelled', 'rejected', 'received', 'completed'].includes(updated.status)) await alert(tx, updated, [row.bu_user_id, row.finance_user_id].filter(user => user !== req.user!.id && user !== row.created_by), updated.status, `${row.kind} request for ${row.category_name}: ${input.remark}`);
      return view(updated, req.user!.id, manager);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 });
    res.json({ success: true, data });
  } catch (error) { requestError(error, next); }
}
function requestError(error: unknown, next: NextFunction) {
  if (error instanceof z.ZodError) return next(new ValidationError('Invalid asset request', error.flatten()));
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return next(new ConflictError('Request changed. Refresh and try again'));
  next(error);
}
