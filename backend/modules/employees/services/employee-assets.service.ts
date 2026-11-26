import { prisma } from '../../../config/database.js';
import { itAssetService } from '../../it-management/assets/services/it-asset.service.js';

export function listAssetCatalog(branchId?: string | null, includeUnscoped = false) {
    return prisma.it_assets.findMany({
      where: { deleted_at: null, employee_id: null, status: 'inventory', ...(branchId ? includeUnscoped ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId } : includeUnscoped ? {} : { branch_id: null }) },
      select: { id: true, name: true, asset_tag: true, type: true, category: true, status: true, serial_number: true, branch_id: true, branches: { select: { id: true, name: true } } },
      orderBy: { name: 'asc' },
    });
  }

export function listEmployeeAssets(employeeId: string) {
    return itAssetService.listMine(employeeId).then(rows => rows.map(({ assignment, ...row }) => ({
      ...row, assigned_date: assignment?.assigned_at ?? null, remark: assignment?.remark ?? null,
    })));
  }

