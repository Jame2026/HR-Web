import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetRead, requireAssetSettingsWrite } from '../services/it-asset-access.js';
import { ConflictError, ValidationError } from '../../../../utils/http-error.js';
import {
    readSharedAssetSetting,
    SHARED_ASSET_SETTING_KEYS,
    writeSharedAssetSetting,
} from '../services/shared-asset-settings.js';

const categoryType = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(100),
        remark: z.string().max(1000).optional(),
        status: z.enum(['Active', 'Inactive']),
    })
    .strict();
export const assetCategoryTypesWriteSchema = z
    .object({
        branch_id: z.uuid().nullable().optional(),
        version: z.string().nullable(),
        types: z.array(categoryType).max(500),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.types.map((item) => item.id)).size === input.types.length &&
            new Set(input.types.map((item) => item.name.toLowerCase())).size === input.types.length,
        { message: 'Category type names and IDs must be unique' }
    );

/**
 * Reads or saves category types after validating input and checking asset settings permissions.
 * Saves require the current catalog version to prevent overwriting another user’s changes.
 */
export async function assetCategoryTypes(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? assetCategoryTypesWriteSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
        if (!parsed.success)
            throw new ValidationError('Invalid asset category types request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = ('types' in input ? input.branch_id : input.branchId) ?? null;
        if (write) await requireAssetSettingsWrite(req);
        else await requireAssetRead(req);
        /**
         * Loads the current catalog and applies a version-checked save only for write requests.
         */
        async function readOrSaveCategoryTypes(tx: Prisma.TransactionClient) {
            const current = await readSharedAssetSetting<z.infer<typeof categoryType>>(
                tx,
                SHARED_ASSET_SETTING_KEYS.categoryTypes,
                'types',
                branchId ?? null
            );
            if (!('types' in input)) return { version: current.version, types: current.items ?? [] };
            return writeSharedAssetSetting(tx, {
                baseKey: SHARED_ASSET_SETTING_KEYS.categoryTypes,
                listKey: 'types',
                expectedVersion: input.version,
                items: input.types,
                conflictMessage: 'Category types changed. Reload before saving',
                current,
            });
        }

        const result = await prisma.$transaction(readOrSaveCategoryTypes, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            ['P2002', 'P2034'].includes(error.code)
        ) {
            return next(new ConflictError('Category types changed. Reload before saving'));
        }
        next(error);
    }
}
