import type { Prisma } from '@prisma/client';
import { ValidationError } from '../../../../utils/http-error.js';

export async function validateAssetPurpose(
    tx: Prisma.TransactionClient,
    input: Record<string, unknown>,
    existing?: Record<string, unknown>,
) {
    const branchId = Object.hasOwn(input, 'branch_id') ? input.branch_id : existing?.branch_id;
    const purpose = String((Object.hasOwn(input, 'use_for') ? input.use_for : existing?.use_for) ?? '').trim();
    if (!branchId || !purpose) return;
    if (existing && branchId === existing.branch_id && purpose === String(existing.use_for ?? '').trim()) return;
    const row = await tx.system_settings.findUnique({ where: { key: `it_asset_purposes:${branchId}` } });
    // Keep older API integrations working until the business unit configures its purposes.
    if (!row?.value) return;
    const options = JSON.parse(row.value).purposes as Array<{ name: string; status: string }>;
    if (!options.some((option) => option.status === 'Active' && option.name === purpose))
        throw new ValidationError('Select an active Use For option for this business unit');
}

export async function validateAssetBrand(
    tx: Prisma.TransactionClient,
    input: Record<string, unknown>,
    existing?: Record<string, unknown>,
) {
    const branchId = Object.hasOwn(input, 'branch_id') ? input.branch_id : existing?.branch_id;
    const brand = Object.hasOwn(input, 'brand') ? input.brand : existing?.brand;
    if (!brand || (existing && branchId === existing.branch_id && brand === existing.brand)) return;
    const row = branchId
        ? await tx.system_settings.findUnique({ where: { key: `it_asset_brands:${branchId}` } })
        : null;
    const brands: Array<{ name: string; status: string }> = row?.value ? JSON.parse(row.value).brands : [];
    if (!brands.some((option) => option.status === 'Active' && option.name === brand))
        throw new ValidationError('Select an active Brand for this business unit');
}
