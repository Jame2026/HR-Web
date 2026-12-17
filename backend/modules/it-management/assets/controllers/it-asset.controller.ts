import type { Request, Response, NextFunction } from 'express';
import { requireAssetManagement, requireAssetRead } from '../services/it-asset-access.js';
import { canAccessAssetInOrg } from '../services/asset-org-scope.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itAssetService } from '../services/it-asset.service.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { assetImportSchema } from '../../validators/it-asset.validator.js';
import { validateInventoryFiles } from '../services/asset-files.js';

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
            for (const asset of input.assets) await validateInventoryFiles(req, asset);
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
            const data = await itAssetService.details(id, access);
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
            await validateInventoryFiles(req, req.body);
            res.status(201).json({
                success: true,
                data: await itAssetService.create(req.body, req.user?.email || req.user!.id, access),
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
            const current = await itAssetService.getScope(req.params.id as string, true);
            const nextBranchId = Object.hasOwn(req.body, 'branch_id') ? req.body.branch_id : current.branchId;
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: nextBranchId ?? null }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            await validateInventoryFiles(req, req.body, current);
            res.json({
                success: true,
                data: await itAssetService.update(
                    req.params.id as string,
                    req.body,
                    req.user?.email || req.user!.id,
                    current.branchId,
                    access
                ),
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
                return next(new ConflictError('Inventory changed. Refresh and try again'));
            }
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
