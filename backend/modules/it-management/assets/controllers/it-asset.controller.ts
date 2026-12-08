import type { Request, Response, NextFunction } from 'express';
import { requireAssetManagement, requireAssetRead } from '../services/it-asset-access.js';
import { canAccessAssetInOrg, canAccessEmployeeInOrg } from '../services/asset-org-scope.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itAssetService } from '../services/it-asset.service.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { assetImportSchema } from '../../validators/it-asset.validator.js';
import { prisma } from '../../../../config/database.js';

export class ItAssetController {
    /**
     * Checks business-unit access before importing the submitted inventory batch.
     */
    async importAssetInventory(req: Request, res: Response, next: NextFunction) {
        try {
            const input = assetImportSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            if (!canAccessRecord(access, { branchId: input.branch_id }, { allowOwn: false }))
                throw new ForbiddenError();
            const branch = await prisma.branches.findFirst({
                where: { id: input.branch_id, deleted_at: null },
            });
            if (!branch) throw new ValidationError('Business unit not found');
            res.status(201).json({
                success: true,
                data: await itAssetService.importAssets(
                    input.branch_id,
                    input.assets,
                    req.user?.email || req.user!.id
                ),
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
                return next(new ConflictError('Inventory changed. Refresh and try again'));
            next(
                error instanceof z.ZodError
                    ? new ValidationError('Invalid asset import', error.flatten())
                    : error
            );
        }
    }

    /**
     * Returns one inventory asset after checking business-unit and organization access.
     */
    async getAssetDetails(req: Request, res: Response, next: NextFunction) {
        try {
            const id = z.uuid().parse(req.params.id);
            const access = await requireAssetRead(req);
            const scope = await itAssetService.getScope(id);
            if (
                !canAccessRecord(access, { branchId: scope.branchId }) ||
                !canAccessAssetInOrg(access.orgScope, scope)
            )
                throw new ForbiddenError();
            const data = await itAssetService.details(id);
            if (!canAccessRecord(access, { branchId: data.branch_id })) throw new ForbiddenError();
            res.json({ success: true, data });
        } catch (error) {
            next(error instanceof z.ZodError ? new ValidationError('Invalid asset ID') : error);
        }
    }

    /**
     * Checks management and recipient permissions before registering inventory.
     */
    async createAssetInventory(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            if (!canAccessRecord(access, { branchId: req.body.branch_id })) throw new ForbiddenError();
            const targetEmployee = req.body.employee_id
                ? await itAssetService.getEmployeeScope(req.body.employee_id)
                : null;
            if (
                targetEmployee &&
                (!canAccessRecord(access, { branchId: targetEmployee.branch_id }) ||
                    !canAccessEmployeeInOrg(access.orgScope, targetEmployee))
            )
                throw new ForbiddenError();
            res.status(201).json({
                success: true,
                data: await itAssetService.create(req.body, req.user?.email || req.user!.id),
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                ['P2034', 'P2002'].includes(error.code)
            )
                return next(new ConflictError('Asset numbering changed. Please save again'));
            next(error);
        }
    }

    /**
     * Checks current and target access before applying an inventory update.
     */
    async updateAssetInventory(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(req.params.id as string);
            const nextBranchId = Object.hasOwn(req.body, 'branch_id') ? req.body.branch_id : current.branchId;
            const nextEmployeeId = Object.hasOwn(req.body, 'employee_id')
                ? req.body.employee_id
                : current.employeeId;
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: nextBranchId ?? null }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            const targetEmployee = nextEmployeeId
                ? await itAssetService.getEmployeeScope(nextEmployeeId)
                : null;
            if (
                targetEmployee &&
                (!canAccessRecord(access, { branchId: targetEmployee.branch_id }) ||
                    !canAccessEmployeeInOrg(access.orgScope, targetEmployee))
            )
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await itAssetService.update(
                    req.params.id as string,
                    req.body,
                    req.user?.email || req.user!.id,
                    current.branchId
                ),
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Checks asset access before moving an unassigned inventory record to the recycle bin.
     */
    async deleteAssetInventory(req: Request, res: Response, next: NextFunction) {
        try {
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(req.params.id as string);
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await itAssetService.remove(
                    req.params.id as string,
                    req.user?.email || req.user!.id,
                    current.branchId
                ),
            });
        } catch (error) {
            next(error);
        }
    }
}
export const itAssetController = new ItAssetController();
