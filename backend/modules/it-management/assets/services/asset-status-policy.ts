import type { Prisma, it_assets } from '@prisma/client';
import { ValidationError } from '../../../../utils/http-error.js';

export const SYSTEM_ASSET_STATUS_IDS: Record<string, string> = {
    inventory: '00000000-0000-4000-8000-000000000001',
    active: '00000000-0000-4000-8000-000000000002',
    maintenance: '00000000-0000-4000-8000-000000000003',
    retired: '00000000-0000-4000-8000-000000000004',
};

/**
 * Keep the lifecycle state canonical; the optional definition supplies its display name and color.
 */
export async function resolveAssetStatus(
    tx: Prisma.TransactionClient,
    data: Record<string, unknown>,
    existing?: Pick<it_assets, 'asset_status_id' | 'status'>
) {
    const state = String(data.status ?? existing?.status ?? 'inventory');
    const explicit = Object.hasOwn(data, 'asset_status_id');
    const id = explicit ? data.asset_status_id : existing?.status === state ? existing.asset_status_id : null;
    if (!id) return { ...data, status: state, asset_status_id: SYSTEM_ASSET_STATUS_IDS[state] ?? null };
    /**
     * Serialize selecting a definition against its edit, deactivation or deletion.
     */
    await tx.$queryRaw`SELECT id FROM public.it_asset_statuses WHERE id = ${String(id)}::uuid FOR SHARE`;
    const definition = await tx.it_asset_statuses.findUnique({ where: { id: String(id) } });
    if (!definition || definition.system_state !== state)
        throw new ValidationError('Asset status does not match its system state');
    if (!definition.is_active && (!existing || existing.asset_status_id !== id || existing.status !== state))
        throw new ValidationError('This asset status is inactive. Choose an active status');
    return { ...data, status: state, asset_status_id: definition.id };
}
