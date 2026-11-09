import type { RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';

/** Scope new onboarding document paths to the request's employee and branch. */
export const storageOnboardingAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    // Existing objects have no request ID; their migration remains outstanding.
    if (segments[0] !== 'onboarding-documents' || !z.string().uuid().safeParse(segments[1]).success) return next();
    const request = await prisma.onboarding_requests.findFirst({
      where: { id: segments[1], deleted_at: null, employees: { deleted_at: null } },
      select: { employee_id: true, employees: { select: { branch_id: true } } },
    });
    if (!request) throw new NotFoundError('Onboarding request not found');
    const access = await getModuleAccess(req, 'onboarding');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.employees.branch_id });
    return next();
  } catch (error) { return next(error); }
};
