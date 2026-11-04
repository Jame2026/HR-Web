import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler.js';
import { prisma } from '../../config/database.js';
import { requireModuleAccess } from '../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../services/model-fields.js';

const router = Router();

// Branch summaries expose aggregates, never employee rows or unrelated settings.
router.get('/branches', asyncHandler(async (req, res) => {
  const access = await requireModuleAccess(req, 'branches');
  const branches = await prisma.branches.findMany({
    where: { deleted_at: null, ...(!access.global && access.branchId ? { id: access.branchId } : {}) },
    orderBy: { name: 'asc' },
  });
  const branchIds = branches.map((branch) => branch.id);
  const [employeeCounts, devices, profiles] = branchIds.length
    ? await Promise.all([
      prisma.employees.groupBy({
        by: ['branch_id'],
        where: { deleted_at: null, branch_id: { in: branchIds } },
        _count: { _all: true },
      }),
      prisma.biometric_devices.findMany({
        where: { branch_id: { in: branchIds } },
        select: { branch_id: true },
        distinct: ['branch_id'],
      }),
      prisma.system_settings.findMany({
        where: { key: { in: branchIds.map((id) => `bu_profile_${id}`) } },
        select: { key: true, value: true },
      }),
    ])
    : [[], [], []];

  const countsByBranch = new Map(employeeCounts.map((row) => [row.branch_id, row._count._all]));
  return res.json({
    success: true,
    data: {
      branches: branches.map((branch) => ({
        ...serializeModelRow('branches', branch),
        employee_count: countsByBranch.get(branch.id) || 0,
      })),
      employeeCounts: employeeCounts.map((row) => ({
        branch_id: row.branch_id,
        count: row._count._all,
      })),
      deviceBranchIds: devices.map((device) => device.branch_id),
      profiles,
    },
  });
}));

export const branchDirectoryRoutes = router;
