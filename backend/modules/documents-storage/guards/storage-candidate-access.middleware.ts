import type { RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { getStorageScopeSegments } from '../../../utils/storage-key.js';

/** Candidate-specific portal and CV-bank paths; unrelated shared prefixes remain legacy. */
export const storageCandidateAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    if (!['candidates', 'resumes'].includes(segments[0]) || !z.string().uuid().safeParse(segments[1]).success) return next();
    const candidate = await prisma.candidates.findFirst({
      where: { id: segments[1], deleted_at: null },
      select: { id: true, job_postings: { select: { branch_id: true } } },
    });
    if (!candidate) throw new NotFoundError('Candidate not found');
    const [access, ownEmployee] = await Promise.all([
      getModuleAccess(req, 'hire'),
      req.user?.employeeId
        ? prisma.employees.findFirst({ where: { id: req.user.employeeId, candidate_id: candidate.id, deleted_at: null }, select: { id: true } })
        : null,
    ]);
    assertRecordAccess(access, { employeeId: ownEmployee?.id, branchId: candidate.job_postings?.branch_id });
    return next();
  } catch (error) { return next(error); }
};
