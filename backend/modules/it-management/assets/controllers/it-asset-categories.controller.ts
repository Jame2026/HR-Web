import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetRead, requireAssetSettingsWrite } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { assetCategoryId } from '../services/asset-category-membership.js';
import { readTaggingSettings, taggingSettingsKey, taggingSettingsSchema } from '../services/asset-tagging.js';
import {
    readSharedAssetSetting,
    SHARED_ASSET_SETTING_KEYS,
    writeSharedAssetSetting,
} from '../services/shared-asset-settings.js';

const category = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(255),
        color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        subType: z.string().max(255),
        trackingBadges: z.array(z.string().max(100)).max(20),
        keywords: z.array(z.string().max(255)).max(50),
        tag: z.string().max(100).optional(),
        status: z.enum(['Active', 'Inactive']).optional(),
        manageQuantity: z.boolean().optional(),
        allowRequest: z.boolean().optional(),
        trackSerialNumber: z.boolean().optional(),
        trackWarranty: z.boolean().optional(),
        trackTagging: z.boolean().optional(),
        serialNumber: z.string().max(255).optional(),
        sellerName: z.string().max(255).optional(),
        invoiceRef: z.string().max(255).optional(),
        serialNumbersList: z.array(z.string().max(255)).max(1000).optional(),
        imageUrl: z.string().nullable().optional(),
        attachments: z
            .array(
                z.object({
                    name: z.string(),
                    url: z.string(),
                    size: z.number().optional(),
                    type: z.string().optional(),
                })
            )
            .max(100)
            .optional(),
    })
    .strict();
export const assetCategoriesWriteSchema = z
    .object({
        branch_id: z.uuid().nullable().optional(),
        version: z.string().nullable(),
        categories: z.array(category).max(500),
        tagging: z
            .object({ version: z.string().nullable(), settings: taggingSettingsSchema })
            .strict()
            .optional(),
    })
    .strict()
    .refine((input) => !input.tagging || Boolean(input.branch_id), {
        message: 'branch_id is required when updating tagging settings',
    })
    .refine(
        (input) =>
            new Set(input.categories.map((item) => item.id)).size === input.categories.length &&
            new Set(input.categories.map((item) => item.name.toLowerCase())).size === input.categories.length,
        { message: 'Category names and IDs must be unique' }
    );

/**
 * Saves business-unit tagging in the category transaction after verifying its version.
 */
async function saveCategoryTagging(
    tx: Prisma.TransactionClient,
    branchId: string,
    input: z.infer<typeof assetCategoriesWriteSchema>
) {
    if (!input.tagging) return;
    const tagging = await readTaggingSettings(tx, branchId!);
    if (tagging.version !== input.tagging.version)
        throw new ConflictError('Asset settings changed. Reload before saving');
    const taggingKey = taggingSettingsKey(branchId!);
    const taggingValue = JSON.stringify({ version: randomUUID(), settings: input.tagging.settings });
    await tx.system_settings.upsert({
        where: { key: taggingKey },
        create: { key: taggingKey, value: taggingValue, type: 'json' },
        update: { value: taggingValue, updated_at: new Date() },
    });
}

/**
 * Renames assets by stable category IDs and rejects deletion of categories still in use.
 */
async function updateAssetCategoryNames(
    tx: Prisma.TransactionClient,
    previous: Array<{ id: string; name: string }>,
    categories: z.infer<typeof category>[]
) {
    const assets = await tx.it_assets.findMany({
        select: { id: true, category: true, type: true, deleted_at: true },
    });
    /**
     * Match by stable category ID and snapshot asset IDs before renaming, including name swaps.
     */
    for (const cat of previous) {
        const replacement = categories.find((item) => item.id === cat.id);
        const matching = assets.filter((asset) => assetCategoryId(asset, previous) === cat.id);
        if (!replacement && matching.some((asset) => !asset.deleted_at)) {
            throw new ConflictError(
                'This category contains assets. Move them to another category before deleting it'
            );
        }
        if (replacement && replacement.name !== cat.name && matching.length) {
            await tx.it_assets.updateMany({
                where: { id: { in: matching.map((asset) => asset.id) } },
                data: { category: replacement.name },
            });
        }
    }
}

/**
 * Reads or saves categories while preserving catalog and tagging version checks.
 */
export async function assetCategories(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? assetCategoriesWriteSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
        if (!parsed.success)
            throw new ValidationError('Invalid asset categories request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = ('categories' in input ? input.branch_id : input.branchId) ?? null;
        const access = write ? await requireAssetSettingsWrite(req) : await requireAssetRead(req);
        if ('tagging' in input && input.tagging) {
            if (!branchId || !canAccessRecord(access, { branchId }, { allowOwn: false }))
                throw new ForbiddenError();
        }
        /**
         * Reads the catalog or saves categories and tagging while preserving their version checks.
         */
        const readOrSaveCategories = async (tx: Prisma.TransactionClient) => {
            const current = await readSharedAssetSetting<z.infer<typeof category>>(
                tx,
                SHARED_ASSET_SETTING_KEYS.categories,
                'categories',
                branchId
            );
            if (!('categories' in input))
                return { version: current.version, categories: current.items ?? null };
            if (current.version !== input.version)
                throw new ConflictError('Categories changed. Reload before saving');
            if (input.tagging) await saveCategoryTagging(tx, branchId!, input);
            await updateAssetCategoryNames(tx, current.items ?? [], input.categories);
            return writeSharedAssetSetting(tx, {
                baseKey: SHARED_ASSET_SETTING_KEYS.categories,
                listKey: 'categories',
                expectedVersion: input.version,
                items: input.categories,
                conflictMessage: 'Categories changed. Reload before saving',
                current,
            });
        };

        const result = await prisma.$transaction(readOrSaveCategories, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            ['P2002', 'P2034'].includes(error.code)
        ) {
            return next(new ConflictError('Categories changed. Reload before saving'));
        }
        next(error);
    }
}
