import { Prisma, type audit_logs, type it_assets } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { applyTransferLocation } from './asset-transfer-location.js';
import { resolveAssetRecord } from './asset-record-state.js';
import { resolveAssetStatus } from './asset-status-policy.js';
import {
    DEFAULT_ASSET_STATUS_TYPES,
    readSharedAssetSetting,
    SHARED_ASSET_SETTING_KEYS,
} from './shared-asset-settings.js';

import { assertInventoryAccess, type AssetAccess } from './it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';

type Tx = Prisma.TransactionClient;

function assertTransferBranches(access: AssetAccess, ...branches: unknown[]) {
    if (access.global) return;
    for (const branchId of branches) {
        if (typeof branchId !== 'string' || !canAccessRecord(access, { branchId }, { allowOwn: false })) {
            throw new ForbiddenError('Transfer outside your business unit');
        }
    }
}

async function authorizedTransferAsset(tx: Tx, id: string, access: AssetAccess) {
    const asset = await tx.it_assets.findFirst({
        where: { id, deleted_at: null },
        include: { employees: { select: { reports_to: true, head_of_department_id: true, department: true, division: true } } },
    });
    if (!asset) throw new NotFoundError('Asset not found');
    assertInventoryAccess(access, asset);
    return asset;
}

async function validateDestinationSite(tx: Tx, input: { branch_id: string; site: string }) {
    const site = await tx.work_locations.findFirst({
        where: { branch_id: input.branch_id, name: input.site, deleted_at: null },
        select: { id: true },
    });
    if (!site) throw new ValidationError('Choose a site in the selected business unit');
}

/**
 * Preserves lifecycle status and rejects a transfer if custody or business unit changed concurrently.
 */
async function updateTransferredAsset(tx: Tx, asset: it_assets, branchId: string, site: string) {
    const data = await resolveAssetStatus(tx, { branch_id: branchId, site }, asset);
    const result = await tx.it_assets.updateMany({
        where: {
            id: asset.id,
            deleted_at: null,
            employee_id: asset.employee_id,
            status: asset.status,
            asset_status_id: asset.asset_status_id,
            branch_id: asset.branch_id,
        },
        data: data as Prisma.it_assetsUncheckedUpdateManyInput,
    });
    if (result.count !== 1) throw new ConflictError('Asset changed. Refresh and try again');
    return tx.it_assets.findUniqueOrThrow({ where: { id: asset.id } });
}

interface TransferDetails {
    type_id: string;
    effective_date: string;
    branch_id: string;
    site: string;
    remark?: string;
    attachments?: Array<{ name: string; url: string }>;
}

interface CreateTransferInput extends TransferDetails {
    expected_branch_id: string | null;
}

interface UpdateTransferInput extends TransferDetails {
    expected_revision: string;
}

interface TransferType {
    id: string;
    name: string;
    status: string;
}

type TransferMetadata = Record<string, unknown>;
type BranchSummary = { id: string; name: string };

/**
 * Loads an active transfer type, allowing an existing inactive type to remain on a correction.
 */
async function getTransferType(tx: Tx, branchId: string | null, typeId: string, retainedTypeId?: unknown) {
    const settings = await readSharedAssetSetting<TransferType>(
        tx,
        SHARED_ASSET_SETTING_KEYS.statusTypes,
        'statusTypes',
        branchId
    );
    const transferType = (settings.items ?? DEFAULT_ASSET_STATUS_TYPES).find((item) => item.id === typeId);
    if (!transferType || (transferType.status !== 'Active' && retainedTypeId !== transferType.id))
        throw new ValidationError('Choose an active change status type');
    return transferType;
}

/**
 * Finds a tag or serial-number conflict when the destination is a different business unit.
 */
async function findDestinationConflict(tx: Tx, asset: it_assets, branchId: string) {
    if (asset.branch_id === branchId) return null;
    const identifiers: Prisma.it_assetsWhereInput[] = [];
    if (asset.asset_tag) identifiers.push({ asset_tag: asset.asset_tag });
    if (asset.serial_number) identifiers.push({ serial_number: asset.serial_number });
    return tx.it_assets.findFirst({
        where: { id: { not: asset.id }, deleted_at: null, branch_id: branchId, OR: identifiers },
        select: { asset_tag: true, serial_number: true },
    });
}

/**
 * Builds the original transfer snapshot so later inventory changes do not rewrite its evidence.
 */
function buildTransferMetadata(
    asset: it_assets,
    input: TransferDetails,
    transferType: TransferType,
    branches: BranchSummary[]
): Prisma.InputJsonObject {
    return {
        asset_name: asset.name,
        asset_tag: asset.asset_tag,
        serial_number: asset.serial_number,
        brand: asset.brand,
        branch_model: asset.branch_model,
        specs: asset.specs,
        asset_category: asset.category,
        asset_type: asset.type,
        use_for: asset.use_for,
        accessory: asset.description,
        condition: asset.condition,
        condition_notes: asset.condition_notes,
        asset_status: asset.status,
        asset_status_id: asset.asset_status_id,
        photo_url: asset.photo_url,
        status_type_id: transferType.id,
        status_type: transferType.name,
        effective_date: input.effective_date,
        transfer_state: 'applied',
        from_branch_id: asset.branch_id,
        from_branch_name: branches.find((branch) => branch.id === asset.branch_id)?.name ?? null,
        to_branch_id: input.branch_id,
        to_branch_name: branches.find((branch) => branch.id === input.branch_id)?.name ?? null,
        from_site: asset.site,
        to_site: input.site,
        remark: input.remark?.trim() || null,
        attachments: input.attachments || [],
    };
}

/**
 * Checks that a destination correction belongs to the latest move and uses a valid, unique location.
 */
async function validateTransferCorrection(
    tx: Tx,
    asset: it_assets,
    sourceEvent: audit_logs,
    metadata: TransferMetadata,
    input: UpdateTransferInput
) {
    const laterTransfer = await tx.audit_logs.findFirst({
        where: {
            module: 'it',
            entity_type: 'it_asset',
            entity_id: asset.id,
            action: 'Status Change',
            metadata: { path: ['status_type'], not: Prisma.DbNull },
            OR: [
                { created_at: { gt: sourceEvent.created_at } },
                { created_at: sourceEvent.created_at, id: { gt: sourceEvent.id } },
            ],
        },
    });
    /**
     * Deleted movement entries still represent a real location change.
     */
    const currentLocationMatches =
        asset.branch_id === metadata.to_branch_id && (asset.site ?? '') === (metadata.to_site ?? '');
    if (laterTransfer || !currentLocationMatches)
        throw new ConflictError(
            'Only the latest transfer can change destination. Create a new transfer for this asset'
        );
    if (input.branch_id === metadata.from_branch_id && input.site === (metadata.from_site ?? ''))
        throw new ValidationError('Transfer destination must differ from its original location');
    await validateDestinationSite(tx, input);
    if (asset.branch_id !== input.branch_id && (asset.asset_tag || asset.serial_number)) {
        const conflict = await findDestinationConflict(tx, asset, input.branch_id);
        if (conflict)
            throw new ConflictError('Asset tag or serial number already exists in the target business unit');
    }
}

/**
 * Builds corrected fields without replacing the original source location or asset snapshot.
 */
function buildCorrectionMetadata(
    sourceEvent: audit_logs,
    revision: string,
    metadata: TransferMetadata,
    asset: it_assets,
    input: UpdateTransferInput,
    transferType: TransferType,
    branchName: string
): Prisma.InputJsonObject {
    return {
        record_id: sourceEvent.id,
        previous_revision: revision,
        record_action: 'Status Change',
        asset_name: metadata.asset_name ?? asset.name,
        asset_tag: metadata.asset_tag ?? asset.asset_tag,
        status_type_id: transferType.id,
        status_type: transferType.name,
        effective_date: input.effective_date,
        transfer_state: 'applied',
        to_branch_id: input.branch_id,
        to_branch_name: branchName,
        to_site: input.site,
        remark: input.remark?.trim() || null,
        attachments: input.attachments ?? [],
    } as Prisma.InputJsonObject;
}

export class AssetTransferService {
    /**
     * Asset Change Status: moves an asset (in stock or assigned) to another business unit and/or site and records
     * a movement entry. Applied immediately; the effective date is kept for history.
     * Logged as the DB-allowed 'Status Change' action; its `status_type` marks it as an asset Change Status.
     */
    async create(id: string, input: CreateTransferInput, actor: string, access: AssetAccess) {
        /**
         * Moves inventory and records its original transfer snapshot atomically.
         */
        const createTransferInTransaction = async (tx: Prisma.TransactionClient) => {
            const asset = await authorizedTransferAsset(tx, id, access);
            assertTransferBranches(access, input.branch_id);
            if (asset.branch_id !== input.expected_branch_id)
                throw new ConflictError('Asset changed. Refresh and try again');
            const transfer = { ...input, site: input.site.trim() };
            if (asset.branch_id === transfer.branch_id && (asset.site ?? '') === transfer.site)
                throw new ValidationError('Choose a different business unit or site');
            const transferType = await getTransferType(tx, asset.branch_id, transfer.type_id);
            const conflict = await findDestinationConflict(tx, asset, transfer.branch_id);
            if (conflict) {
                if (conflict.asset_tag && conflict.asset_tag === asset.asset_tag)
                    throw new ConflictError('Asset Tag ID already exists in the target business unit');
                throw new ConflictError('Serial Number already exists in the target business unit');
            }
            const branchIds = [transfer.branch_id];
            if (asset.branch_id) branchIds.unshift(asset.branch_id);
            const branches = await tx.branches.findMany({
                where: { id: { in: branchIds }, deleted_at: null, status: 'active' },
                select: { id: true, name: true },
            });
            if (!branches.some(branch => branch.id === transfer.branch_id))
                throw new ValidationError('Choose an active business unit');
            await validateDestinationSite(tx, transfer);
            const updatedAsset = await updateTransferredAsset(tx, asset, transfer.branch_id, transfer.site);
            await tx.audit_logs.create({
                data: {
                    module: 'it',
                    entity_type: 'it_asset',
                    entity_id: id,
                    action: 'Status Change',
                    actor_name: actor,
                    branch_id: transfer.branch_id,
                    description: `Status Changed (${transferType.name}): ${asset.name} (${
                        asset.asset_tag || 'No tag'
                    })`,
                    metadata: buildTransferMetadata(asset, transfer, transferType, branches),
                },
            });
            return updatedAsset;
        };

        return prisma.$transaction(createTransferInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }

    /**
     * Correct a transfer while keeping its source evidence and original location intact.
     */
    async updateInTransaction(tx: Tx, sourceEvent: audit_logs, input: UpdateTransferInput, actor: string, access: AssetAccess) {
        const resolvedRecord = await resolveAssetRecord(tx, sourceEvent);
        const metadata = resolvedRecord.metadata;
        if (resolvedRecord.deleted || resolvedRecord.revision !== input.expected_revision)
            throw new ConflictError('Transfer changed. Refresh and try again');
        if (!sourceEvent.entity_id || !metadata.status_type) throw new NotFoundError('Transfer not found');
        assertTransferBranches(access, sourceEvent.branch_id, metadata.from_branch_id, metadata.to_branch_id, input.branch_id);
        const asset = await authorizedTransferAsset(tx, sourceEvent.entity_id, access);
        const transferType = await getTransferType(
            tx,
            asset.branch_id,
            input.type_id,
            metadata.status_type_id
        );
        const destinationBranch = await tx.branches.findFirst({
            where: { id: input.branch_id, deleted_at: null, status: 'active' },
        });
        if (!destinationBranch) throw new ValidationError('Choose an active business unit');
        const destinationChanged =
            input.branch_id !== metadata.to_branch_id || input.site !== metadata.to_site;
        if (destinationChanged) {
            await validateTransferCorrection(tx, asset, sourceEvent, metadata, input);
            await applyTransferLocation(tx, asset, input.branch_id, input.site);
        }
        return tx.audit_logs.create({
            data: {
                module: 'it',
                entity_type: 'it_asset_record',
                entity_id: sourceEvent.id,
                action: 'Record Updated',
                branch_id: input.branch_id,
                actor_name: actor,
                description: `Transfer corrected: ${asset.name}`,
                metadata: buildCorrectionMetadata(
                    sourceEvent,
                    resolvedRecord.revision,
                    metadata,
                    asset,
                    input,
                    transferType,
                    destinationBranch.name
                ),
            },
        });
    }

    /**
     * Deletes an asset Change Status entry from the movement history. Audit-safe: the original event is
     * kept and a 'Record Deleted' change marks it deleted. The asset itself is not moved back.
     */
    async remove(eventId: string, actor: string, access: AssetAccess) {
        /**
         * Marks the transfer record deleted without undoing its applied inventory location.
         */
        const deleteTransferInTransaction = async (tx: Prisma.TransactionClient) => {
            const sourceEvent = await tx.audit_logs.findFirst({
                where: { id: eventId, module: 'it', entity_type: 'it_asset', action: 'Status Change' },
            });
            const metadata = sourceEvent?.metadata as Record<string, unknown> | null;
            if (!sourceEvent?.entity_id || !metadata?.status_type)
                throw new NotFoundError('Change status record not found');
            const resolvedRecord = await resolveAssetRecord(tx, sourceEvent);
            assertTransferBranches(access, sourceEvent.branch_id, metadata.from_branch_id, resolvedRecord.metadata.to_branch_id);
            await authorizedTransferAsset(tx, sourceEvent.entity_id, access);
            if (resolvedRecord.deleted)
                throw new ConflictError('This record was already deleted. Refresh and try again');
            return tx.audit_logs.create({
                data: {
                    module: 'it',
                    entity_type: 'it_asset_record',
                    entity_id: sourceEvent.id,
                    branch_id: sourceEvent.branch_id,
                    action: 'Record Deleted',
                    actor_name: actor,
                    description: `Status Change record deleted: ${
                        metadata.asset_name || sourceEvent.entity_id
                    }`,
                    metadata: {
                        record_id: sourceEvent.id,
                        previous_revision: resolvedRecord.revision,
                        record_action: 'Status Change',
                        asset_name: metadata.asset_name ?? null,
                        asset_tag: metadata.asset_tag ?? null,
                    } as Prisma.InputJsonObject,
                },
            });
        };

        return prisma.$transaction(deleteTransferInTransaction, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }
}
export const assetTransferService = new AssetTransferService();
