import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement, requireAssetSettingsWrite } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import {
    activeAssetApprover,
    assetApproverCandidates,
    syncPendingAssetApprovalRules,
} from '../services/asset-approval-settings.js';

export const assetApprovalSettingsWriteSchema = z
    .object({
        branch_id: z.uuid(),
        expected_revision: z.uuid().nullable(),
        bu_user_id: z.uuid(),
        finance_user_id: z.uuid(),
        approval_mode: z.enum(['AND', 'OR']).optional(),
    })
    .strict();

/**
 * Reads or saves business-unit approvers with administrator and revision checks.
 */
export async function assetApprovalSettings(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const input = write
            ? assetApprovalSettingsWriteSchema.parse(req.body)
            : z.object({ branchId: z.uuid() }).strict().parse(req.query);
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = write ? await requireAssetSettingsWrite(req, branchId) : await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        /**
         * Saves approvers and synchronizes pending approval rules in one version-checked transaction.
         */
        const saveApprovalSettings = async (tx: Prisma.TransactionClient) => {
            const existing = await tx.it_asset_approval_settings.findUnique({
                where: { branch_id: branchId },
            });
            if (!('bu_user_id' in input)) return existing;
            if (input.bu_user_id === input.finance_user_id)
                throw new ValidationError('BU and Finance must be different approvers');
            if ((existing?.revision ?? null) !== input.expected_revision)
                throw new ConflictError('Approver settings changed. Reload before saving');
            const branch = await tx.branches.findFirst({
                where: { id: branchId, deleted_at: null, status: 'active' },
            });
            if (!branch) throw new ValidationError('Business unit must be active');
            await activeAssetApprover(tx, input.bu_user_id, branchId);
            await activeAssetApprover(tx, input.finance_user_id, branchId);
            const data = {
                branch_id: branchId,
                bu_user_id: input.bu_user_id,
                finance_user_id: input.finance_user_id,
                approval_mode: input.approval_mode ?? existing?.approval_mode ?? 'AND',
                revision: randomUUID(),
                updated_by: req.user!.id,
                updated_at: new Date(),
            };
            if (!existing) await tx.it_asset_approval_settings.create({ data });
            else {
                const saved = await tx.it_asset_approval_settings.updateMany({
                    where: { branch_id: branchId, revision: existing.revision },
                    data,
                });
                if (saved.count !== 1)
                    throw new ConflictError('Approver settings changed. Reload before saving');
            }
            if (input.approval_mode)
                await syncPendingAssetApprovalRules(tx, branchId, input.approval_mode, {
                    id: req.user!.id,
                    name: req.user?.email || req.user!.id,
                });
            return data;
        };

        const settings = !write
            ? await prisma.it_asset_approval_settings.findUnique({ where: { branch_id: branchId } })
            : await prisma.$transaction(saveApprovalSettings, {
                  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                  timeout: 30000,
              });
        const candidates = access.canManageSettings ? await assetApproverCandidates(prisma, branchId) : [];
        res.json({ success: true, data: { settings, candidates, canConfigure: access.canManageSettings } });
    } catch (error) {
        if (error instanceof z.ZodError)
            return next(new ValidationError('Invalid approver settings', error.flatten()));
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code))
            return next(new ConflictError('Approver settings changed. Reload before saving'));
        next(error);
    }
}
