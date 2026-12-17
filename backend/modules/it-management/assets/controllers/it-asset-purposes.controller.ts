import {
    readSharedAssetSetting,
    writeSharedAssetSetting,
    DEFAULT_ASSET_STATUS_TYPES,
} from '../services/shared-asset-settings.js';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetRead, requireAssetSettingsWrite } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const option = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(255),
        remark: z.string().max(1000).optional(),
        status: z.enum(['Active', 'Inactive']),
    })
    .strict();
/** Request body schemas for saving each option catalog; `shared` catalogs take an optional branch_id. Used by the handler and the API docs. */
export function assetOptionsWriteSchemas(shared: boolean) {
    const settings = z
        .object({
            branch_id: shared ? z.uuid().nullable().optional() : z.uuid(),
            version: z.string().nullable(),
        })
        .strict();
    const options = z.array(option).max(500);
    const schemas = {
        purposes: settings
            .extend({ purposes: options })
            .transform(({ purposes, ...input }) => ({ ...input, items: purposes })),
        models: settings
            .extend({ models: options })
            .transform(({ models, ...input }) => ({ ...input, items: models })),
        brands: settings
            .extend({ brands: options })
            .transform(({ brands, ...input }) => ({ ...input, items: brands })),
        statusTypes: settings
            .extend({ statusTypes: options })
            .transform(({ statusTypes, ...input }) => ({ ...input, items: statusTypes })),
    };
    return schemas;
}
/**
 * Creates a settings handler while keeping shared and business-unit storage rules explicit.
 */
function createAssetOptionsHandler({
    storageKey,
    listKey,
    label,
    shared = false,
    defaults = [],
}: {
    storageKey: string;
    listKey: 'purposes' | 'models' | 'brands' | 'statusTypes';
    label: string;
    shared?: boolean;
    defaults?: Array<z.infer<typeof option>>;
}) {
    const schemas = assetOptionsWriteSchemas(shared);
    const unique = (items: Array<z.infer<typeof option>>) =>
        new Set(items.map((item) => item.id)).size === items.length &&
        new Set(items.map((item) => item.name.toLowerCase())).size === items.length;
    const duplicateMessage = `${label} names and IDs must be unique`;
    const query = z.object({ branchId: shared ? z.uuid().optional() : z.uuid() }).strict();
    const conflict = () => new ConflictError(`${label} options changed. Reload before saving`);

    /**
     * Loads shared defaults or the selected business unit's saved options.
     */
    async function loadOptions(branchId: string | null) {
        if (shared) {
            const current = await readSharedAssetSetting<z.infer<typeof option>>(
                prisma,
                storageKey,
                listKey,
                branchId
            );
            /**
             * Never-saved lists start from their defaults (e.g. the built-in Change Status Types).
             */
            return { version: current.version, [listKey]: current.items ?? defaults };
        }
        const current = await prisma.system_settings.findUnique({
            where: { key: `${storageKey}:${branchId}` },
        });
        const config = current?.value ? JSON.parse(current.value) : { version: null, [listKey]: [] };
        return config;
    }

    /**
     * Saves options with the existing optimistic version and transaction checks.
     */
    async function saveOptions(
        branchId: string | null,
        input: z.infer<(typeof schemas)[keyof typeof schemas]>
    ) {
        const { items } = input;
        /**
         * Writes shared or business-unit options with the existing catalog version guard.
         */
        const saveAssetOptions = async (tx: Prisma.TransactionClient) => {
            if (shared) {
                const current = await readSharedAssetSetting<z.infer<typeof option>>(
                    tx,
                    storageKey,
                    listKey,
                    branchId
                );
                return writeSharedAssetSetting(tx, {
                    baseKey: storageKey,
                    listKey,
                    expectedVersion: input.version,
                    items,
                    conflictMessage: `${label} options changed. Reload before saving`,
                    current,
                });
            }
            const key = `${storageKey}:${branchId}`;
            const current = await tx.system_settings.findUnique({ where: { key } });
            const version = current?.value ? JSON.parse(current.value).version : null;
            if (version !== input.version) throw conflict();
            const updated = { version: randomUUID(), [listKey]: items };
            const value = JSON.stringify(updated);
            if (current) {
                const saved = await tx.system_settings.updateMany({
                    where: { key, value: current.value },
                    data: { value, updated_at: new Date() },
                });
                if (saved.count !== 1) throw conflict();
            } else {
                await tx.system_settings.create({ data: { key, value, type: 'json' } });
            }
            return updated;
        };

        return prisma.$transaction(saveAssetOptions, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }

    /**
     * Validates settings requests and checks permissions before reading or saving options.
     */
    return async function handleAssetOptions(req: Request, res: Response, next: NextFunction) {
        try {
            const input = req.method === 'PUT' ? schemas[listKey].parse(req.body) : null;
            const branchId = input ? input.branch_id ?? null : query.parse(req.query).branchId ?? null;
            const access = input ? await requireAssetSettingsWrite(req, shared ? null : branchId) : await requireAssetRead(req);
            if (!shared && (!branchId || !canAccessRecord(access, { branchId }, { allowOwn: false })))
                throw new ForbiddenError();
            if (!input) {
                const data = await loadOptions(branchId);
                return res.json({ success: true, data });
            }
            const { items } = input;
            if (!unique(items)) throw new ValidationError(duplicateMessage);
            const result = await saveOptions(branchId, input);
            res.json({ success: true, data: result });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                ['P2002', 'P2034'].includes(error.code)
            )
                return next(conflict());
            next(
                error instanceof z.ZodError
                    ? new ValidationError(`Invalid ${label} settings`, error.flatten())
                    : error
            );
        }
    };
}

export const assetPurposes = createAssetOptionsHandler({
    storageKey: 'it_asset_purposes',
    listKey: 'purposes',
    label: 'Use For',
    shared: true,
});
export const assetBranchModels = createAssetOptionsHandler({
    storageKey: 'it_asset_branch_models',
    listKey: 'models',
    label: 'Model',
});
export const assetBrands = createAssetOptionsHandler({
    storageKey: 'it_asset_brands',
    listKey: 'brands',
    label: 'Brand',
    shared: true,
});
export const assetStatusTypes = createAssetOptionsHandler({
    storageKey: 'it_asset_status_types',
    listKey: 'statusTypes',
    label: 'Change Status Type',
    shared: true,
    defaults: DEFAULT_ASSET_STATUS_TYPES,
});
