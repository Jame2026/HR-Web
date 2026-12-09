import type { Prisma, it_assets } from '@prisma/client';
import { ConflictError, ValidationError } from '../../../../utils/http-error.js';
type Tx = Prisma.TransactionClient;

/**
 * Location changes preserve custody and lifecycle state. Validate the destination before applying the move.
 */
export async function applyTransferLocation(
    tx: Tx,
    asset: it_assets,
    branchId: string | null,
    site: string | null
) {
    if (branchId) {
        const branch = await tx.branches.findFirst({
            where: { id: branchId, deleted_at: null, status: 'active' },
        });
        if (!branch) throw new ValidationError('The transfer business unit is no longer active');
        if (
            site &&
            !(await tx.work_locations.findFirst({
                where: { branch_id: branchId, name: site, deleted_at: null },
            }))
        )
            throw new ValidationError('The transfer site is no longer available');
    }
    if (asset.branch_id !== branchId && (asset.asset_tag || asset.serial_number)) {
        const clash = await tx.it_assets.findFirst({
            where: {
                id: { not: asset.id },
                branch_id: branchId,
                deleted_at: null,
                OR: [
                    ...(asset.asset_tag ? [{ asset_tag: asset.asset_tag }] : []),
                    ...(asset.serial_number ? [{ serial_number: asset.serial_number }] : []),
                ],
            },
        });
        if (clash)
            throw new ConflictError(
                'Asset tag or serial number already exists in the transfer business unit'
            );
    }
    const result = await tx.it_assets.updateMany({
        where: {
            id: asset.id,
            deleted_at: null,
            branch_id: asset.branch_id,
            site: asset.site,
            employee_id: asset.employee_id,
            status: asset.status,
            asset_status_id: asset.asset_status_id,
        },
        data: { branch_id: branchId, site },
    });
    if (result.count !== 1) throw new ConflictError('Asset changed. Refresh and try again');
}
