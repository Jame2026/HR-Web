import type { Prisma } from '@prisma/client';
import { assetCategoryId } from './asset-category-membership.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { readSharedAssetSetting, SHARED_ASSET_SETTING_KEYS } from './shared-asset-settings.js';

export interface AssetCategoryPolicy {
    id: string;
    name: string;
    subType?: string;
    tag?: string;
    status?: string;
    trackingBadges?: string[];
    manageQuantity?: boolean;
    allowRequest?: boolean;
    trackSerialNumber?: boolean;
    trackWarranty?: boolean;
    trackTagging?: boolean;
}
/**
 * Uses an explicit category feature flag before falling back to its legacy tracking badge.
 */
export const categoryFlag = (category: AssetCategoryPolicy, flag: keyof AssetCategoryPolicy, badge: string) =>
    typeof category[flag] === 'boolean'
        ? (category[flag] as boolean)
        : !!category.trackingBadges?.includes(badge);

/**
 * Loads the shared category policy catalog with legacy business-unit fallback.
 */
export async function assetCategoriesFor(
    tx: Pick<Prisma.TransactionClient, 'system_settings'>,
    branchId: string | null = null
) {
    const { items } = await readSharedAssetSetting<AssetCategoryPolicy>(
        tx,
        SHARED_ASSET_SETTING_KEYS.categories,
        'categories',
        branchId
    );
    return items;
}

/**
 * Applies category rules for quantity, serial numbers, tags and warranty fields.
 */
export async function applyAssetCategoryPolicy(
    tx: Prisma.TransactionClient,
    input: Record<string, unknown>,
    existing?: Record<string, unknown>
) {
    const merged = { ...existing, ...input };
    const categories = await assetCategoriesFor(tx, merged.branch_id as string | null);
    /**
     * Unconfigured branches retain legacy behavior until categories are saved.
     */
    if (categories === null) {
        if (Number(input.quantity ?? 1) !== 1)
            throw new ValidationError('Enable Manage Quantity in a saved category before bulk creation');
        const data = { ...input };
        const tag = String(merged.asset_tag ?? '').trim();
        if (
            tag &&
            (!existing || Object.hasOwn(input, 'asset_tag') || merged.branch_id !== existing.branch_id)
        ) {
            const duplicate = await tx.it_assets.findFirst({
                where: {
                    branch_id: merged.branch_id as string | null,
                    deleted_at: null,
                    ...(existing?.id ? { id: { not: existing.id as string } } : {}),
                    asset_tag: { equals: tag, mode: 'insensitive' },
                },
            });
            if (duplicate) throw new ValidationError('Asset Tag ID already exists in this business unit');
            if (Object.hasOwn(input, 'asset_tag')) data.asset_tag = tag;
        }
        return { data, quantity: 1, tagging: true };
    }
    const id = assetCategoryId(merged, categories);
    const category = categories.find((item) => item.id === id);
    if (!category) throw new ValidationError('Select a saved asset category for this business unit');
    const changingCategory =
        !existing ||
        merged.category !== existing.category ||
        merged.branch_id !== existing.branch_id ||
        assetCategoryId(existing, categories) !== id;
    if (category.status === 'Inactive' && changingCategory)
        throw new ValidationError('This asset category is inactive');
    const quantity = Number(input.quantity ?? 1);
    if (quantity !== 1 && !categoryFlag(category, 'manageQuantity', 'Manage Quantity'))
        throw new ValidationError('Manage Quantity is disabled for this category');
    if (
        quantity > 1 &&
        (categoryFlag(category, 'trackSerialNumber', 'Track Serial Number') || merged.employee_id)
    )
        throw new ValidationError('Create serial-tracked or assigned assets one unit at a time');
    const data = { ...input };
    if (String(merged.category ?? '').trim() && typeof category.subType === 'string')
        data.type = category.subType;
    const serial = categoryFlag(category, 'trackSerialNumber', 'Track Serial Number');
    const warranty = categoryFlag(category, 'trackWarranty', 'Track Warranty');
    const tagging = categoryFlag(category, 'trackTagging', 'Track Tagging');
    const relevant = (keys: string[]) => changingCategory || keys.some((key) => Object.hasOwn(input, key));
    if (tagging && relevant(['asset_tag']) && String(merged.asset_tag ?? '').trim()) {
        const tag = String(merged.asset_tag).trim();
        const duplicate = await tx.it_assets.findFirst({
            where: {
                branch_id: merged.branch_id as string | null,
                deleted_at: null,
                ...(existing?.id ? { id: { not: existing.id as string } } : {}),
                asset_tag: { equals: tag, mode: 'insensitive' },
            },
        });
        if (duplicate) throw new ValidationError('Asset Tag ID already exists in this business unit');
        if (Object.hasOwn(input, 'asset_tag')) data.asset_tag = tag;
    }
    if (serial && relevant(['serial_number']) && !String(merged.serial_number ?? '').trim())
        throw new ValidationError('Serial Number is required for this category');
    if (serial && relevant(['serial_number']) && merged.serial_number) {
        const duplicate = await tx.it_assets.findFirst({
            where: {
                branch_id: merged.branch_id as string | null,
                deleted_at: null,
                ...(existing?.id ? { id: { not: existing.id as string } } : {}),
                serial_number: { equals: String(merged.serial_number).trim(), mode: 'insensitive' },
            },
        });
        if (duplicate) throw new ValidationError('Serial Number already exists in this business unit');
        if (Object.hasOwn(input, 'serial_number')) data.serial_number = String(input.serial_number).trim();
    }
    if (
        warranty &&
        relevant(['warranty_years', 'warranty_from', 'warranty_to']) &&
        (merged.warranty_years == null || !merged.warranty_from || !merged.warranty_to)
    )
        throw new ValidationError('Warranty Year, From and To are required for this category');
    for (const [enabled, keys] of [
        [serial, ['serial_number']],
        /**
         * Warranty is optional (never rejected) when the category does not track it; tracking only makes it required.
         */
        [tagging, ['asset_tag']],
    ] as const) {
        if (!enabled)
            for (const key of keys) {
                /**
                 * Keep existing historical values, but do not accept new tracking data while disabled.
                 */
                const value = input[key];
                const old = existing?.[key];
                const day = (item: unknown) =>
                    item instanceof Date ? item.toISOString().slice(0, 10) : item;
                if (value != null && value !== '' && day(value) !== day(old))
                    throw new ValidationError(`${key} tracking is disabled for this category`);
                delete data[key];
            }
    }
    return { data, quantity, tagging };
}
