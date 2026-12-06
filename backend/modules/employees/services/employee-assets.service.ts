import { loadEmployeeAssetLocations } from './employee-asset-location.js';
import { prisma } from '../../../config/database.js';
import { itAssetService } from '../../it-management/assets/services/it-asset.service.js';
import { type AssetOrgScope, canAccessAssetInOrg } from '../../it-management/assets/services/asset-org-scope.js';

export async function listAssetCatalog(branchId?: string | null, includeUnscoped = false, orgScope?: AssetOrgScope) {
    const rows = await prisma.it_assets.findMany({
      where: { deleted_at: null, employee_id: null, status: 'inventory', ...(branchId ? includeUnscoped ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId } : includeUnscoped ? {} : { branch_id: null }) },
      select: { id: true, name: true, asset_tag: true, type: true, category: true, status: true, serial_number: true, branch_id: true, employee_id: true, branches: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });
    return orgScope?.restricted ? rows.filter((row) => canAccessAssetInOrg(orgScope, row)) : rows;
  }

export async function listEmployeeAssets(
  employeeId: string,
  canViewManagement: (branchId: string | null) => boolean,
) {
  const [assigned, returned] = await Promise.all([
    itAssetService.listMine(employeeId),
    itAssetService.listMyReturns(employeeId, true),
  ]);
  const assetIds = [...new Set([...assigned.map((asset) => asset.id), ...returned.flatMap((record) => record.asset_id ? [record.asset_id] : [])])];
  const branchIds = [...new Set(returned.flatMap((record) => record.branch_id ? [record.branch_id] : []))];

  const [inventory, branches] = await Promise.all([
    assetIds.length ? prisma.it_assets.findMany({
      // Deleted assets are included so past returns still show the asset's recorded details.
      where: { id: { in: assetIds } },
      select: {
        id: true, branch_id: true, employee_id: true, status: true, deleted_at: true, use_for: true, description: true,
        site: true, branches: { select: { id: true, name: true } },
        vendor_supplier: true, lifecycle_years: true, warranty_years: true, warranty_from: true,
        warranty_to: true, purchase_date: true, price: true, price_currency: true, attachments: true,
      },
    }) : [],
    branchIds.length ? prisma.branches.findMany({
      where: { id: { in: branchIds } }, select: { id: true, name: true },
    }) : [],
  ]);
  const inventoryById = new Map(inventory.map((asset) => [asset.id, asset]));
  const effectiveLocations = await loadEmployeeAssetLocations(prisma, assetIds);
  // Repair start (latest "Maintenance" event) for returned assets that are currently under repair.
  const repairIds = inventory.filter((asset) => asset.status === 'maintenance' && !asset.deleted_at).map((asset) => asset.id);
  const repairEvents = repairIds.length ? await prisma.audit_logs.findMany({
    where: { module: 'it', entity_type: 'it_asset', entity_id: { in: repairIds }, action: 'Maintenance' },
    orderBy: { created_at: 'desc' },
    select: { entity_id: true, created_at: true },
  }) : [];
  const repairStartedAt = new Map<string, string>();
  for (const event of repairEvents)
    if (event.entity_id && !repairStartedAt.has(event.entity_id))
      repairStartedAt.set(event.entity_id, event.created_at.toISOString().slice(0, 10));
  const repairShown = new Set<string>();
  const branchesById = new Map(branches.map(({ id, name }) => [id, { name }]));

  function managementDetails(asset: (typeof inventory)[number]) {
    return {
      vendor_supplier: asset.vendor_supplier,
      lifecycle_years: asset.lifecycle_years,
      purchase_date: asset.purchase_date,
      price: asset.price?.toNumber() ?? null,
      price_currency: asset.price_currency,
      attachments: asset.attachments,
    };
  }

  return [
    ...assigned.map((row) => {
      const asset = inventoryById.get(row.id);
      const management = !!asset && asset.employee_id === employeeId && canViewManagement(asset.branch_id);
      return {
        ...row, ...effectiveLocations.get(row.id), management,
        ...(management && asset ? { ...managementDetails(asset), warranty_years: asset.warranty_years } : {}),
        assigned_date: row.assignment?.assigned_at ?? null,
        remark: row.assignment?.remark ?? null,
      };
    }),
    ...returned.map(({ branch_id, ...record }) => {
      const asset = record.asset_id ? inventoryById.get(record.asset_id) : undefined;
      // Permission is checked against the asset's current business unit, which owns these details.
      const management = !!asset && canViewManagement(asset.branch_id);
      return {
        ...record, management,
        branches: asset ? asset.branches : branch_id ? branchesById.get(branch_id) ?? null : null,
        site: asset ? asset.site : record.site,
        ...(record.asset_id ? effectiveLocations.get(record.asset_id) : {}),
        ...(management && asset ? {
          ...managementDetails(asset),
          use_for: asset.use_for,
          description: asset.description,
          warranty_years: asset.warranty_years,
          warranty_from: asset.warranty_from,
          warranty_to: asset.warranty_to,
        } : {}),
        assigned_date: record.return_record.assigned_at,
        remark: record.return_record.remark,
        // The asset may have been deleted after this return; it can no longer be edited.
        asset_deleted: !asset || !!asset.deleted_at,
        // Only the most recent return of an asset (list is newest first) carries its current repair.
        repair_started_at:
          record.asset_id && repairStartedAt.has(record.asset_id) && !repairShown.has(record.asset_id)
            ? (repairShown.add(record.asset_id), repairStartedAt.get(record.asset_id)!)
            : null,
      };
    }),
  ];
}
