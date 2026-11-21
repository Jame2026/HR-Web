import { prisma } from '../../../config/database.js';

export function listAssetCatalog(branchId?: string | null) {
    return prisma.it_assets.findMany({
      where: { deleted_at: null, employee_id: null, status: 'inventory', ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}) },
      select: { id: true, name: true, asset_tag: true, type: true, category: true, status: true, serial_number: true, branch_id: true, branches: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });
  }

export function listEmployeeAssets(employeeId: string) {
    return prisma.it_assets.findMany({
      where: { employee_id: employeeId, deleted_at: null },
      select: { id: true, name: true, asset_tag: true, type: true, serial_number: true, status: true, created_at: true, description: true },
      orderBy: { created_at: 'desc' },
    }).then((rows) => rows.map(({ description, ...row }) => ({ ...row, remark: description })));
  }

