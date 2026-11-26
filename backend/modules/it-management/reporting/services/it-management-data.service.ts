import { prisma } from '../../../../config/database.js';

const employeeSummary = {
  id: true, first_name: true, last_name: true, department: true, avatar_url: true,
  employee_code: true, position: true, employment_type: true, contract_type: true, join_date: true,
  status: true, line_manager: true, work_locations: { select: { name: true } },
} as const;

export class ItManagementDataService {
  async getData(branchId: string | null, accessibleBranchId: string | null, global: boolean) {
    const branches = await prisma.branches.findMany({
      where: { deleted_at: null, ...(!global ? { id: accessibleBranchId ?? '00000000-0000-0000-0000-000000000000' } : {}) },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    if (!branchId) return { branches, assets: [], tickets: [], employees: [], history: [], categories: null, categoryVersion: null };

    const [assets, tickets, employees, categorySetting, history] = await Promise.all([
      prisma.it_assets.findMany({
        where: { deleted_at: null, ...(global ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId }) },
        include: { employees: { select: employeeSummary }, branches: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.it_tickets.findMany({
        where: { deleted_at: null, ...(global ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId }) },
        include: { branches: { select: { id: true, name: true } } },
        orderBy: { created_at: 'desc' },
      }),
      prisma.employees.findMany({
        where: { branch_id: branchId, deleted_at: null },
        select: { ...employeeSummary, role: true, branch_id: true },
        orderBy: { first_name: 'asc' },
      }),
      prisma.system_settings.findUnique({ where: { key: `it_asset_categories:${branchId}` } }),
      prisma.audit_logs.findMany({
        where: { module: 'it', entity_type: { in: ['it_asset', 'it_asset_record'] }, action: { in: ['Created', 'Assigned', 'Returned', 'Updated', 'Maintenance', 'Status Change', 'Deleted', 'Record Updated', 'Record Deleted'] }, ...(global ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: branchId }) },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    ]);

    const config = categorySetting?.value ? JSON.parse(categorySetting.value) : { categories: null, version: null };
    return {
      categories: config.categories, categoryVersion: config.version,
      branches,
      assets: assets.map((asset) => ({ ...asset, price: asset.price == null ? null : Number(asset.price) })),
      tickets,
      employees,
      history,
    };
  }
}

export const itManagementDataService = new ItManagementDataService();
