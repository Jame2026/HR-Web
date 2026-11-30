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
        id: true, branch_id: true, employee_id: true, use_for: true, description: true,
        vendor_supplier: true, lifecycle_years: true, warranty_years: true, warranty_from: true,
        warranty_to: true, purchase_date: true, price: true, price_currency: true, attachments: true,
      },
    }) : [],
    branchIds.length ? prisma.branches.findMany({
      where: { id: { in: branchIds } }, select: { id: true, name: true },
    }) : [],
  ]);
  const inventoryById = new Map(inventory.map((asset) => [asset.id, asset]));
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
        ...row, management,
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
        branches: branch_id ? branchesById.get(branch_id) ?? null : null,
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
      };
    }),
  ];
}
