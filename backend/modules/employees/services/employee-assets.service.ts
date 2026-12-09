import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { itAssetService } from '../../it-management/assets/services/it-asset.service.js';
import { type AssetOrgScope, canAccessAssetInOrg } from '../../it-management/assets/services/asset-org-scope.js';
import { loadEmployeeAssetLocations } from './employee-asset-location.js';

export async function listAssetCatalog(
    branchId?: string | null,
    includeUnscoped = false,
    orgScope?: AssetOrgScope,
) {
    const where: Prisma.it_assetsWhereInput = {
        deleted_at: null,
        employee_id: null,
        status: 'inventory',
    };

    if (branchId) {
        if (includeUnscoped) {
            where.OR = [{ branch_id: branchId }, { branch_id: null }];
        } else {
            where.branch_id = branchId;
        }
    } else if (!includeUnscoped) {
        where.branch_id = null;
    }

    const assets = await prisma.it_assets.findMany({
        where,
        select: {
            id: true,
            name: true,
            asset_tag: true,
            type: true,
            category: true,
            status: true,
            serial_number: true,
            branch_id: true,
            employee_id: true,
            branches: { select: { id: true, name: true } },
        },
        orderBy: { name: 'asc' },
    });

    if (orgScope?.restricted) {
        return assets.filter(asset => canAccessAssetInOrg(orgScope, asset));
    }

    return assets;
}

export async function listEmployeeAssets(
    employeeId: string,
    canViewManagement: (branchId: string | null) => boolean,
) {
    const [assigned, returned] = await Promise.all([
        itAssetService.listMine(employeeId),
        itAssetService.listMyReturns(employeeId, true),
    ]);

    const assetIds = new Set(assigned.map(asset => asset.id));
    const branchIds = new Set<string>();
    for (const record of returned) {
        if (record.asset_id) assetIds.add(record.asset_id);
        if (record.branch_id) branchIds.add(record.branch_id);
    }

    const [inventory, branches] = await Promise.all([
        assetIds.size ? prisma.it_assets.findMany({
            // Include deleted assets so completed returns retain their details.
            where: { id: { in: [...assetIds] } },
            select: {
                id: true,
                branch_id: true,
                employee_id: true,
                status: true,
                deleted_at: true,
                use_for: true,
                description: true,
                site: true,
                branches: { select: { id: true, name: true } },
                vendor_supplier: true,
                lifecycle_years: true,
                warranty_years: true,
                warranty_from: true,
                warranty_to: true,
                purchase_date: true,
                price: true,
                price_currency: true,
                attachments: true,
            },
        }) : [],
        branchIds.size ? prisma.branches.findMany({
            where: { id: { in: [...branchIds] } },
            select: { id: true, name: true },
        }) : [],
    ]);

    const inventoryById = new Map(inventory.map(asset => [asset.id, asset]));
    const branchesById = new Map(branches.map(branch => [branch.id, { name: branch.name }]));
    const effectiveLocations = await loadEmployeeAssetLocations(prisma, [...assetIds]);

    const repairAssetIds = inventory
        .filter(asset => asset.status === 'maintenance' && !asset.deleted_at)
        .map(asset => asset.id);
    const repairEvents = repairAssetIds.length ? await prisma.audit_logs.findMany({
        where: {
            module: 'it',
            entity_type: 'it_asset',
            entity_id: { in: repairAssetIds },
            action: 'Maintenance',
        },
        orderBy: { created_at: 'desc' },
        select: { entity_id: true, created_at: true },
    }) : [];

    const repairStartDates = new Map<string, string>();
    for (const event of repairEvents) {
        if (!event.entity_id || repairStartDates.has(event.entity_id)) continue;
        repairStartDates.set(event.entity_id, event.created_at.toISOString().slice(0, 10));
    }

    function getManagementDetails(asset: (typeof inventory)[number]) {
        return {
            vendor_supplier: asset.vendor_supplier,
            lifecycle_years: asset.lifecycle_years,
            purchase_date: asset.purchase_date,
            price: asset.price?.toNumber() ?? null,
            price_currency: asset.price_currency,
            attachments: asset.attachments,
        };
    }

    const assignedRecords = assigned.map(record => {
        const asset = inventoryById.get(record.id);
        const management = !!asset && asset.employee_id === employeeId && canViewManagement(asset.branch_id);
        const managementDetails = management && asset
            ? { ...getManagementDetails(asset), warranty_years: asset.warranty_years }
            : {};

        return {
            ...record,
            ...effectiveLocations.get(record.id),
            management,
            ...managementDetails,
            assigned_date: record.assignment?.assigned_at ?? null,
            remark: record.assignment?.remark ?? null,
        };
    });

    const repairsShown = new Set<string>();
    const returnedRecords = returned.map(({ branch_id, ...record }) => {
        const asset = record.asset_id ? inventoryById.get(record.asset_id) : undefined;
        // Access uses the stored asset BU, even when the displayed location follows a future transfer.
        const management = !!asset && canViewManagement(asset.branch_id);
        const managementDetails = management && asset ? {
            ...getManagementDetails(asset),
            use_for: asset.use_for,
            description: asset.description,
            warranty_years: asset.warranty_years,
            warranty_from: asset.warranty_from,
            warranty_to: asset.warranty_to,
        } : {};

        let businessUnit: { id?: string; name: string } | null = null;
        if (asset) {
            businessUnit = asset.branches;
        } else if (branch_id) {
            businessUnit = branchesById.get(branch_id) ?? null;
        }

        let repairStartedAt: string | null = null;
        if (record.asset_id && !repairsShown.has(record.asset_id)) {
            const repairDate = repairStartDates.get(record.asset_id);
            if (repairDate) {
                repairStartedAt = repairDate;
                // Returns are newest first; show the current repair only on the latest return.
                repairsShown.add(record.asset_id);
            }
        }

        return {
            ...record,
            management,
            branches: businessUnit,
            site: asset ? asset.site : record.site,
            ...(record.asset_id ? effectiveLocations.get(record.asset_id) : {}),
            ...managementDetails,
            assigned_date: record.return_record.assigned_at,
            remark: record.return_record.remark,
            asset_deleted: !asset || !!asset.deleted_at,
            repair_started_at: repairStartedAt,
        };
    });

    return [...assignedRecords, ...returnedRecords];
}
