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

const condition = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(100),
        remark: z.string().max(1000).optional(),
        status: z.enum(['Active', 'Inactive']),
    })
    .strict();
export const assetConditionsWriteSchema = z
    .object({
        branch_id: z.uuid().nullable().optional(),
        version: z.string().nullable(),
        conditions: z.array(condition).max(500),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.conditions.map((item) => item.id)).size === input.conditions.length &&
            new Set(input.conditions.map((item) => item.name.toLowerCase())).size === input.conditions.length,
        { message: 'Condition names and IDs must be unique' }
    );

/**
 * Reads or saves condition definitions after checking input, permissions and catalog version.
 */
export async function assetConditions(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? assetConditionsWriteSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
        if (!parsed.success)
            throw new ValidationError('Invalid asset conditions request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = ('conditions' in input ? input.branch_id : input.branchId) ?? null;
        if (write) await requireAssetSettingsWrite(req);
        else await requireAssetRead(req);
        /**
         * Reads the condition catalog or applies a version-checked catalog save.
         */
        const readOrSaveAssetConditions = async (tx: Prisma.TransactionClient) => {
            const current = await readSharedAssetSetting<z.infer<typeof condition>>(
                tx,
                SHARED_ASSET_SETTING_KEYS.conditions,
                'conditions',
                branchId ?? null
            );
            if (!('conditions' in input))
                return { version: current.version, conditions: current.items ?? [] };
            return writeSharedAssetSetting(tx, {
                baseKey: SHARED_ASSET_SETTING_KEYS.conditions,
                listKey: 'conditions',
                expectedVersion: input.version,
                items: input.conditions,
                conflictMessage: 'Conditions changed. Reload before saving',
                current,
            });
        };

        const result = await prisma.$transaction(readOrSaveAssetConditions, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            ['P2002', 'P2034'].includes(error.code)
        ) {
            return next(new ConflictError('Conditions changed. Reload before saving'));
        }
        next(error);
    }
}
