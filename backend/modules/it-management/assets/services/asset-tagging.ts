import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { assetCategoriesFor } from './asset-category-policy.js';
import { assetCategoryId } from './asset-category-membership.js';
import { ValidationError } from '../../../../utils/http-error.js';

export const taggingSettingsSchema = z
    .object({
        propertyOf: z.string().trim().max(255),
        taggingMode: z.enum(['Manual', 'Auto']),
        prefix: z.string().trim().max(40),
        tagSegment: z.enum(['Tag', 'None']),
        sequenceNumber: z
            .string()
            .regex(/^\d{1,10}$/)
            .refine((value) => Number(value) >= 1),
    })
    .strict();
export const defaultTaggingSettings: z.infer<typeof taggingSettingsSchema> = {
    propertyOf: '',
    taggingMode: 'Auto',
    prefix: '',
    tagSegment: 'Tag',
    sequenceNumber: '0001',
};
/**
 * Builds the storage key for one business unit’s asset tagging configuration.
 */
export const taggingSettingsKey = (branchId: string) => `it_asset_tagging:${branchId}`;
/**
 * Loads business-unit tagging settings or the default configuration when none is saved.
 */
export async function readTaggingSettings(tx: Prisma.TransactionClient, branchId: string) {
    const row = await tx.system_settings.findUnique({ where: { key: taggingSettingsKey(branchId) } });
    return row?.value
        ? (JSON.parse(row.value) as { version: string; settings: z.infer<typeof taggingSettingsSchema> })
        : { version: null, settings: defaultTaggingSettings };
}

/**
 * Preview does not reserve a number. Allocation runs inside the asset's serializable transaction.
 * Builds the next category tag and advances its sequence only when allocation is requested.
 */
export async function nextAssetTag(
    tx: Prisma.TransactionClient,
    branchId: string,
    categoryName: string,
    reserve = false
) {
    const { settings } = await readTaggingSettings(tx, branchId);
    const categories = (await assetCategoriesFor(tx, branchId)) ?? [];
    const category = categories.find(
        (item) => item.id === assetCategoryId({ category: categoryName }, categories)
    );
    if (category && !category.tag?.trim()) return null;
    const parts = [settings.prefix, settings.tagSegment === 'Tag' ? category?.tag?.trim() : ''].filter(
        Boolean
    );
    const stem = `${parts.join('-') || 'AST'}-`;
    const key = `it_asset_tag_sequence:${branchId}:${createHash('sha256')
        .update(stem.toLowerCase())
        .digest('hex')}`;
    const counter = await tx.system_settings.findUnique({ where: { key } });
    let number = Math.max(Number(settings.sequenceNumber), Number(counter?.value || 0) + 1);
    /**
     * Include historical/deleted IDs so a printed tag is never issued again.
     */
    const existing = await tx.it_assets.findMany({
        where: { branch_id: branchId },
        select: { asset_tag: true },
    });
    for (const asset of existing) {
        if (!asset.asset_tag?.toLowerCase().startsWith(stem.toLowerCase())) continue;
        const suffix = asset.asset_tag.slice(stem.length);
        if (/^\d+$/.test(suffix)) number = Math.max(number, Number(suffix) + 1);
    }
    if (!Number.isSafeInteger(number)) throw new ValidationError('Asset tag sequence is exhausted');
    const tag = stem + String(number).padStart(settings.sequenceNumber.length, '0');
    if (tag.length > 100) throw new ValidationError('Asset tag pattern exceeds 100 characters');
    if (reserve) {
        await tx.system_settings.upsert({
            where: { key },
            create: { key, value: String(number), type: 'string' },
            update: { value: String(number), updated_at: new Date() },
        });
    }
    return tag;
}
