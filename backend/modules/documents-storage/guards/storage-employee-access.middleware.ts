import type { RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';

/** Protect legacy employee-ID paths while other object prefixes are migrated separately. */
export const storageEmployeeAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    if (segments[0] !== 'employees' || !z.string().uuid().safeParse(segments[1]).success) return next();
    const employee = await prisma.employees.findFirst({
      where: { id: segments[1], deleted_at: null },
      select: { id: true, branch_id: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');
    const access = await getModuleAccess(req, 'employees');
    assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id });
    return next();
  } catch (error) { return next(error); }
};
