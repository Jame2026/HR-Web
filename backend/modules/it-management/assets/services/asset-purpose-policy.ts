import type { Prisma } from '@prisma/client';
import { ValidationError } from '../../../../utils/http-error.js';
import { readSharedAssetSetting, SHARED_ASSET_SETTING_KEYS } from './shared-asset-settings.js';

/**
 * Checks a supplied asset purpose against the active configured purpose catalog.
 */
export async function validateAssetPurpose(
    tx: Prisma.TransactionClient,
    input: Record<string, unknown>,
    existing?: Record<string, unknown>
) {
    const branchId = Object.hasOwn(input, 'branch_id') ? input.branch_id : existing?.branch_id;
    const purpose = String(
        (Object.hasOwn(input, 'use_for') ? input.use_for : existing?.use_for) ?? ''
    ).trim();
    if (!purpose) return;
    if (existing && purpose === String(existing.use_for ?? '').trim()) return;
    const { items } = await readSharedAssetSetting<{ name: string; status: string }>(
        tx,
        SHARED_ASSET_SETTING_KEYS.purposes,
        'purposes',
        typeof branchId === 'string' ? branchId : null
    );
    /**
     * Keep older API integrations working until purposes are configured.
     */
    if (items === null) return;
    if (!items.some((option) => option.status === 'Active' && option.name === purpose))
        throw new ValidationError('Select an active Use For option');
}

/**
 * Checks a supplied brand against the active configured brand catalog.
 */
export async function validateAssetBrand(
    tx: Prisma.TransactionClient,
    input: Record<string, unknown>,
    existing?: Record<string, unknown>
) {
    const branchId = Object.hasOwn(input, 'branch_id') ? input.branch_id : existing?.branch_id;
    const brand = Object.hasOwn(input, 'brand') ? input.brand : existing?.brand;
    if (!brand || (existing && brand === existing.brand)) return;
    const { items } = await readSharedAssetSetting<{ name: string; status: string }>(
        tx,
        SHARED_ASSET_SETTING_KEYS.brands,
        'brands',
        typeof branchId === 'string' ? branchId : null
    );
    const brands = items ?? [];
    if (!brands.some((option) => option.status === 'Active' && option.name === brand))
        throw new ValidationError('Select an active Brand');
}
