import type { RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';

/** Keeps outside-work evidence scoped to its working-outside record and employee. */
export const storageWorkingOutsideAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    if (segments[0] !== 'outside-work') return next();
    if (!z.string().uuid().safeParse(segments[1]).success || !['in', 'out'].includes(segments[2]) || !segments[3]) {
      throw new ValidationError('Invalid outside-work object key');
    }
    const record = await prisma.working_outside.findFirst({
      where: { id: segments[1], deleted_at: null },
      select: { employee_id: true, assigned_by: true, employees_working_outside_employee_idToemployees: { select: { branch_id: true } } },
    });
    if (!record) throw new NotFoundError('Working outside record not found');
    const access = await getModuleAccess(req, 'working-outside');
    const branchId = record.employees_working_outside_employee_idToemployees.branch_id;
    const read = req.path === '/download-url';
    if (read && access.employeeId === record.assigned_by) return next();
    assertRecordAccess(access, { employeeId: record.employee_id, branchId });
    return next();
  } catch (error) { return next(error); }
};
