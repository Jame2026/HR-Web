import type { Request, Response, NextFunction } from 'express';
import { requireAssetManagement, requireAssetRead } from '../services/it-asset-access.js';
import { canAccessAssetInOrg, canAccessEmployeeInOrg } from '../services/asset-org-scope.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itAssetService } from '../services/it-asset.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { batchAssignmentSchema, batchReturnSchema } from '../../validators/asset-assignment.validator.js';
import { assetTransferEditSchema, assetChangeStatusSchema, assetImportSchema, assetAttachmentsSchema } from '../../validators/it-asset.validator.js';
import { prisma } from '../../../../config/database.js';

export class ItAssetController {
    async importAssets(req: Request, res: Response, next: NextFunction) {
        try {
            const input = assetImportSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false }))
                throw new ForbiddenError();
            const branch = await prisma.branches.findFirst({ where: { id: input.branch_id, deleted_at: null } });
            if (!branch) throw new ValidationError('Business unit not found');
            res.status(201).json({
                success: true,
                data: await itAssetService.importAssets(input.branch_id, input.assets, req.user?.email || req.user!.id),
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
                return next(new ConflictError('Inventory changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid asset import', error.flatten()) : error);
        }
    }
    async details(req: Request, res: Response, next: NextFunction) {
        try {
            const id = z.uuid().parse(req.params.id);
            const access = await requireAssetRead(req);
            const scope = await itAssetService.getScope(id);
            if (!canAccessRecord(access, { branchId: scope.branchId }) || !canAccessAssetInOrg(access.orgScope, scope))
                throw new ForbiddenError();
            const data = await itAssetService.details(id);
            if (!canAccessRecord(access, { branchId: data.branch_id })) throw new ForbiddenError();
            res.json({ success: true, data });
        } catch (error) {
            next(error instanceof z.ZodError ? new ValidationError('Invalid asset ID') : error);
        }
    }
    async batch(req: Request, res: Response, next: NextFunction, returning = false) {
        try {
            const input = returning ? batchReturnSchema.parse(req.body) : batchAssignmentSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            const targetEmployee = 'assignments' in input ? await itAssetService.getEmployeeScope(input.employee_id) : null;
            const employeeBranchId = targetEmployee?.branch_id ?? null;
            if (
                'assignments' in input &&
                (!canAccessRecord(access, { branchId: employeeBranchId }) ||
                    !canAccessEmployeeInOrg(access.orgScope, targetEmployee))
            )
                throw new ForbiddenError();
            const items = 'assignments' in input ? input.assignments : input.assets;
            const scopes = new Map<string, string | null>();
            for (const item of items) {
                const current = await itAssetService.getScope(item.asset_id);
                if (!canAccessRecord(access, { branchId: current.branchId }) || !canAccessAssetInOrg(access.orgScope, current))
                    throw new ForbiddenError();
                scopes.set(item.asset_id, current.branchId);
            }
            const actor = req.user?.email || req.user!.id;
            const data =
                'assignments' in input
                    ? await itAssetService.assignBatch(input.employee_id, input.assignments, actor, scopes)
                    : await itAssetService.returnBatch(
                          input.employee_id,
                          input.assets,
                          { date: input.date, remark: input.remark, attachments: input.attachments },
                          actor,
                          scopes,
                      );
            res.json({ success: true, data });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
                return next(new ConflictError('Asset changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid asset request', error.flatten()) : error);
        }
    }
    async assignAsset(req: Request, res: Response, next: NextFunction) {
        try {
            const input = z
                .object({
                    asset_id: z.uuid(),
                    employee_id: z.uuid(),
                    date: z.iso.date().optional(),
                    remark: z.string().trim().max(2000).optional(),
                    attachments: assetAttachmentsSchema.optional(),
                })
                .strict()
                .safeParse(req.body);
            if (!input.success)
                return res.status(400).json({ success: false, message: 'Invalid asset assignment request' });
            const access = await requireAssetManagement(req);
            const { asset_id, employee_id, ...record } = input.data;
            const current = await itAssetService.getScope(asset_id);
            const targetEmployee = await itAssetService.getEmployeeScope(employee_id);
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: targetEmployee.branch_id }) ||
                !canAccessAssetInOrg(access.orgScope, current) ||
                !canAccessEmployeeInOrg(access.orgScope, targetEmployee)
            )
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await itAssetService.update(
                    asset_id,
                    { employee_id, status: 'active' },
                    req.user?.email || req.user!.id,
                    current.branchId,
                    false,
                    undefined,
                    record,
                ),
            });
        } catch (error) {
            next(error);
        }
    }
    async myReturns(req: Request, res: Response, next: NextFunction) {
        try {
            if (!z.object({}).strict().safeParse(req.query).success)
                return res.status(400).json({ success: false, message: 'Personal asset filters are not supported' });
            res.json({ success: true, data: await itAssetService.listMyReturns(req.user?.employeeId) });
        } catch (error) {
            next(error);
        }
    }
    async mine(req: Request, res: Response, next: NextFunction) {
        try {
            if (!z.object({}).strict().safeParse(req.query).success)
                return res.status(400).json({ success: false, message: 'Personal asset filters are not supported' });
            res.json({ success: true, data: await itAssetService.listMine(req.user?.employeeId) });
        } catch (error) {
            next(error);
        }
    }
    async assignByTags(req: Request, res: Response, next: NextFunction) {
        try {
            const input = z
                .object({
                    employee_id: z.uuid(),
                    asset_tags: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
                })
                .strict()
                .safeParse(req.body);
            if (!input.success)
                return res.status(400).json({ success: false, message: 'Invalid asset assignment request' });
            const access = await requireAssetManagement(req);
            const targetEmployee = await itAssetService.getEmployeeScope(input.data.employee_id);
            const employeeBranchId = targetEmployee.branch_id;
            if (
                !canAccessRecord(access, { branchId: employeeBranchId }) ||
                !canAccessEmployeeInOrg(access.orgScope, targetEmployee)
            )
                throw new ForbiddenError();
            return res.json({
                success: true,
                data: await itAssetService.assignByTags(
                    input.data.employee_id,
                    input.data.asset_tags,
                    employeeBranchId,
                    req.user?.email || req.user!.id,
                    access.global,
                    access.orgScope,
                ),
            });
        } catch (error) {
            next(error);
        }
    }
    async create(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            if (!canAccessRecord(access, { branchId: req.body.branch_id })) throw new ForbiddenError();
            const targetEmployee = req.body.employee_id
                ? await itAssetService.getEmployeeScope(req.body.employee_id)
                : null;
            if (targetEmployee) {
                if (
                    !canAccessRecord(access, { branchId: targetEmployee.branch_id }) ||
                    !canAccessEmployeeInOrg(access.orgScope, targetEmployee)
                )
                    throw new ForbiddenError();
            }
            res.status(201).json({
                success: true,
                data: await itAssetService.create(req.body, req.user?.email || req.user!.id),
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code))
                return next(new ConflictError('Asset numbering changed. Please save again'));
            next(error);
        }
    }
    async update(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(req.params.id as string);
            const nextBranchId = Object.hasOwn(req.body, 'branch_id') ? req.body.branch_id : current.branchId;
            const nextEmployeeId = Object.hasOwn(req.body, 'employee_id') ? req.body.employee_id : current.employeeId;
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: nextBranchId ?? null }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            const targetEmployee = nextEmployeeId ? await itAssetService.getEmployeeScope(nextEmployeeId) : null;
            if (targetEmployee) {
                if (
                    !canAccessRecord(access, { branchId: targetEmployee.branch_id }) ||
                    !canAccessEmployeeInOrg(access.orgScope, targetEmployee)
                )
                    throw new ForbiddenError();
            }
            res.json({
                success: true,
                data: await itAssetService.update(
                    req.params.id as string,
                    req.body,
                    req.user?.email || req.user!.id,
                    current.branchId,
                ),
            });
        } catch (error) {
            next(error);
        }
    }
    async changeStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const id = z.uuid().parse(req.params.id);
            const input = assetChangeStatusSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(id);
            // Managers need access to both the current and the target business unit.
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: input.branch_id }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            res.json({ success: true, data: await itAssetService.changeStatus(id, input, req.user?.email || req.user!.id) });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code))
                return next(new ConflictError('Asset changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid change status request', error.flatten()) : error);
        }
    }
    async editStatusChange(req: Request, res: Response, next: NextFunction) {
        try {
            const eventId = z.uuid().parse(req.params.eventId);
            const input = assetTransferEditSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            const result = await prisma.$transaction(async tx => {
                const source = await tx.audit_logs.findFirst({ where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' } });
                if (!source?.entity_id) throw new NotFoundError('Transfer not found');
                const asset = await tx.it_assets.findFirst({ where: { id: source.entity_id, deleted_at: null }, include: { employees: true } });
                if (!asset) throw new NotFoundError('Asset not found');
                if (!canAccessRecord(access, { branchId: asset.branch_id }) ||
                    !canAccessRecord(access, { branchId: input.branch_id }) ||
                    !canAccessAssetInOrg(access.orgScope, asset, asset.employees)) throw new ForbiddenError();
                return itAssetService.editStatusChangeInTransaction(tx, source, input, req.user?.email || req.user!.id);
            }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
            res.json({ success: true, data: result });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code))
                return next(new ConflictError('Transfer changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid transfer correction', error.flatten()) : error);
        }
    }
    async deleteStatusChange(req: Request, res: Response, next: NextFunction) {
        try {
            const eventId = z.uuid().parse(req.params.eventId);
            const access = await requireAssetManagement(req);
            const event = await prisma.audit_logs.findFirst({
                where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' },
                select: { entity_id: true, branch_id: true },
            });
            if (!event?.entity_id) throw new NotFoundError('Change status record not found');
            const current = await itAssetService.getScope(event.entity_id);
            // Managers of the asset's current BU, or of the BU the change was recorded in.
            if (
                !(canAccessRecord(access, { branchId: current.branchId }) || canAccessRecord(access, { branchId: event.branch_id })) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            res.json({ success: true, data: await itAssetService.deleteStatusChange(eventId, req.user?.email || req.user!.id) });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
                return next(new ConflictError('Record changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid change status record') : error);
        }
    }
    async returnAsset(req: Request, res: Response, next: NextFunction) {
        try {
            const input = z
                .object({
                    expected_employee_id: z.uuid(),
                    expected_assignment_id: z.uuid().optional(),
                    date: z.iso.date().optional(),
                    remark: z.string().trim().max(2000).optional(),
                    attachments: assetAttachmentsSchema.optional(),
                })
                .strict()
                .safeParse(req.body);
            if (!input.success)
                return res
                    .status(400)
                    .json({ success: false, message: 'Expected employee is required to return an asset' });
            const id = req.params.id as string;
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(id);
            if (!canAccessRecord(access, { branchId: current.branchId }) || !canAccessAssetInOrg(access.orgScope, current))
                throw new ForbiddenError();
            const { expected_employee_id, ...record } = input.data;
            res.json({
                success: true,
                data: await itAssetService.returnAsset(
                    id,
                    req.user?.email || req.user!.id,
                    current.branchId,
                    expected_employee_id,
                    record,
                ),
            });
        } catch (error) {
            next(error);
        }
    }
    async remove(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(req.params.id as string);
            if (!canAccessRecord(access, { branchId: current.branchId }) || !canAccessAssetInOrg(access.orgScope, current))
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await itAssetService.remove(
                    req.params.id as string,
                    req.user?.email || req.user!.id,
                    current.branchId,
                ),
            });
        } catch (error) {
            next(error);
        }
    }
}
export const itAssetController = new ItAssetController();
