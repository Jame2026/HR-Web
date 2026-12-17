import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetRead, requireAssetSettingsWrite } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import {
    nextAssetTag,
    readTaggingSettings,
    taggingSettingsKey,
    taggingSettingsSchema,
} from '../services/asset-tagging.js';

const readSchema = z.object({ branchId: z.uuid(), category: z.string().max(255).optional() }).strict();
export const assetTaggingWriteSchema = z
    .object({
        branch_id: z.uuid(),
        version: z.string().nullable(),
        settings: taggingSettingsSchema,
    })
    .strict();

/**
 * Reads the next asset tag or saves business-unit tagging settings with version protection.
 */
export async function assetTagging(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const input = write ? assetTaggingWriteSchema.parse(req.body) : readSchema.parse(req.query);
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = write ? await requireAssetSettingsWrite(req, branchId) : await requireAssetRead(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        /**
         * Reads tagging configuration or saves a version-checked replacement.
         */
        const readOrSaveTaggingSettings = async (tx: Prisma.TransactionClient) => {
            const config = await readTaggingSettings(tx, branchId);
            if (!('settings' in input))
                return {
                    ...config,
                    nextTag: await nextAssetTag(tx, branchId, input.category ?? ''),
                };
            if (input.version !== config.version)
                throw new ConflictError('Asset settings changed. Reload before saving');
            const updated = { version: randomUUID(), settings: input.settings };
            const key = taggingSettingsKey(branchId);
            await tx.system_settings.upsert({
                where: { key },
                create: { key, value: JSON.stringify(updated), type: 'json' },
                update: { value: JSON.stringify(updated), updated_at: new Date() },
            });
            return updated;
        };

        const result = await prisma.$transaction(readOrSaveTaggingSettings, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code))
            return next(new ConflictError('Asset settings changed. Reload before saving'));
        next(
            error instanceof z.ZodError
                ? new ValidationError('Invalid asset tagging settings', error.flatten())
                : error
        );
    }
}
