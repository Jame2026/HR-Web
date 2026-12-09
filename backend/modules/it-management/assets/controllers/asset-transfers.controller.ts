import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import {
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from '../../../../utils/http-error.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg } from '../services/asset-org-scope.js';
import { assetTransferService } from '../services/asset-transfer.service.js';
import { itAssetService } from '../services/it-asset.service.js';
import { resolveAssetRecord } from '../services/asset-record-state.js';
import {
    createAssetTransferSchema,
    patchAssetTransferSchema,
    assetTransferEditSchema,
} from '../../validators/it-asset.validator.js';

export class AssetTransfersController {
    /**
     * Validates management access and creates an asset transfer.
     */
    async createAssetTransfer(req: Request, res: Response, next: NextFunction) {
        try {
            const { asset_id: id, ...input } = createAssetTransferSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            const current = await itAssetService.getScope(id);
            /**
             * Managers need access to both the current and the target business unit.
             */
            if (
                !canAccessRecord(access, { branchId: current.branchId }) ||
                !canAccessRecord(access, { branchId: input.branch_id }) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await assetTransferService.create(id, input, req.user?.email || req.user!.id),
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                ['P2034', 'P2002'].includes(error.code)
            )
                return next(new ConflictError('Asset changed. Refresh and try again'));
            next(
                error instanceof z.ZodError
                    ? new ValidationError('Invalid change status request', error.flatten())
                    : error
            );
        }
    }

    /**
     * Validates a partial correction and updates the transfer in one transaction.
     */
    async updateAssetTransfer(req: Request, res: Response, next: NextFunction) {
        try {
            const eventId = z.uuid().parse(req.params.id);
            const patch = patchAssetTransferSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            /**
             * Loads the corrected transfer, verifies source and destination access, and saves the revision.
             */
            async function applyTransferCorrection(tx: Prisma.TransactionClient) {
                const sourceEvent = await tx.audit_logs.findFirst({
                    where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' },
                });
                if (!sourceEvent?.entity_id) throw new NotFoundError('Transfer not found');
                const resolvedRecord = await resolveAssetRecord(tx, sourceEvent);
                const metadata = resolvedRecord.metadata;
                const input = assetTransferEditSchema.parse({
                    type_id: metadata.status_type_id,
                    effective_date: metadata.effective_date,
                    branch_id: metadata.to_branch_id,
                    site: metadata.to_site,
                    remark: metadata.remark ?? '',
                    attachments: metadata.attachments ?? [],
                    ...patch,
                });
                const asset = await tx.it_assets.findFirst({
                    where: { id: sourceEvent.entity_id, deleted_at: null },
                    include: { employees: true },
                });
                if (!asset) throw new NotFoundError('Asset not found');
                if (
                    !canAccessRecord(access, { branchId: asset.branch_id }) ||
                    !canAccessRecord(access, { branchId: input.branch_id }) ||
                    !canAccessAssetInOrg(access.orgScope, asset, asset.employees)
                )
                    throw new ForbiddenError();
                return assetTransferService.updateInTransaction(
                    tx,
                    sourceEvent,
                    input,
                    req.user?.email || req.user!.id
                );
            }

            const result = await prisma.$transaction(applyTransferCorrection, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            });
            res.json({ success: true, data: result });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                ['P2034', 'P2002'].includes(error.code)
            )
                return next(new ConflictError('Transfer changed. Refresh and try again'));
            next(
                error instanceof z.ZodError
                    ? new ValidationError('Invalid transfer correction', error.flatten())
                    : error
            );
        }
    }

    /**
     * Checks access before removing a transfer record from display.
     */
    async deleteAssetTransfer(req: Request, res: Response, next: NextFunction) {
        try {
            const eventId = z.uuid().parse(req.params.id);
            const access = await requireAssetManagement(req);
            const event = await prisma.audit_logs.findFirst({
                where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' },
                select: { entity_id: true, branch_id: true },
            });
            if (!event?.entity_id) throw new NotFoundError('Change status record not found');
            const current = await itAssetService.getScope(event.entity_id);
            /**
             * Managers of the asset's current BU, or of the BU the change was recorded in.
             */
            if (
                !(
                    canAccessRecord(access, { branchId: current.branchId }) ||
                    canAccessRecord(access, { branchId: event.branch_id })
                ) ||
                !canAccessAssetInOrg(access.orgScope, current)
            )
                throw new ForbiddenError();
            res.json({
                success: true,
                data: await assetTransferService.remove(eventId, req.user?.email || req.user!.id),
            });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
                return next(new ConflictError('Record changed. Refresh and try again'));
            next(error instanceof z.ZodError ? new ValidationError('Invalid change status record') : error);
        }
    }
}
export const assetTransfersController = new AssetTransfersController();
