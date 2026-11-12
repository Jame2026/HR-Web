import type { RequestHandler } from 'express';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';

/** Signed contract files require a persisted contract and access to its branch. */
export const storageContractAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    if (segments[0] !== 'contracts') return next();
    if (!segments[1] || segments[2] !== 'signed' || !segments[3]) throw new ValidationError('Invalid contract object key');
    const contract = await prisma.employment_contracts.findFirst({
      where: { id: segments[1], deleted_at: null },
      select: { candidate_id: true, branch_id: true },
    });
    if (!contract) throw new NotFoundError('Contract not found');
    const [access, ownEmployee] = await Promise.all([
      getModuleAccess(req, 'hire'),
      req.path === '/download-url' && req.user?.employeeId && contract.candidate_id
        ? prisma.employees.findFirst({ where: { id: req.user.employeeId, candidate_id: contract.candidate_id, deleted_at: null }, select: { id: true } })
        : null,
    ]);
    assertRecordAccess(access, { employeeId: ownEmployee?.id, branchId: contract.branch_id });
    return next();
  } catch (error) { return next(error); }
};
