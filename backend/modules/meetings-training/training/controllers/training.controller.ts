import express, { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { getModuleAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { recordRouterService } from '../../../../services/record-router.service.js';
import { AppError, ValidationError } from '../../../../utils/http-error.js';
import { uuid } from '../../shared/booking-helpers.js';
import { trainingService } from '../services/training.service.js';
import { trainingEnrollmentService } from '../services/training-enrollment.service.js';

import { getHttpsStorageProxyOrigin } from '../../../documents-storage/controllers/storage.controller.js';
import { trainingCourseService } from '../services/training-course.service.js';
import { COVER_TOO_LARGE, MAX_COVER_BYTES, trainingCoverService } from '../services/training-course-cover.service.js';
import { courseBody } from '../training-course.validator.js';

const catalogQuery = z.object({ branchId: uuid.optional() }).strict();
const learnerQuery = z.object({
  filter: z.enum(['all', 'not_started', 'in_progress', 'finished']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict();
const enrollBody = z.object({
  employeeIds: z.array(uuid).min(1).max(500),
  finishBy: z.iso.date().nullable().optional(),
}).strict();

function parse<T extends z.ZodType>(schema: T, value: unknown, message: string): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new ValidationError(message, z.flattenError(result.error));
  return result.data;
}
const courseId = (req: Request) => parse(uuid, req.params.id, 'Invalid course ID');
const moduleAccess = (req: Request) => requireModuleAccess(req, 'training');
const reply = (work: (req: Request) => Promise<unknown>): RequestHandler => async (req, res, next) => {
  try { res.json({ success: true, data: await work(req) }); } catch (error) { next(error); }
};

const router = Router();

router.get('/training/catalog', reply(async (req) => {
  const { branchId } = parse(catalogQuery, req.query, 'Invalid catalog query');
  return trainingService.catalog(await moduleAccess(req), branchId, getHttpsStorageProxyOrigin(req));
}));
router.get('/training/courses/:id', reply(async (req) => trainingService.course(await moduleAccess(req), courseId(req), getHttpsStorageProxyOrigin(req))));

/** The saved course as the contract's Course, after writing the audit entry. */
async function saved(req: Request, action: 'created' | 'updated', id: string, branchId: string | null) {
  await recordRouterService.audit(req, 'training', 'training_courses', action, id, branchId);
  const { description: _d, breakdown: _b, canManage: _m, canEnroll: _e, ...course } =
    await trainingService.course(await moduleAccess(req), id, getHttpsStorageProxyOrigin(req));
  return course;
}
router.post('/training/courses', reply(async (req) => {
  const input = parse(courseBody, req.body, 'Invalid course');
  const { id, branchId } = await trainingCourseService.save(req, await moduleAccess(req), input);
  return saved(req, 'created', id, branchId);
}));
router.put('/training/courses/:id', reply(async (req) => {
  const id = courseId(req);
  const input = parse(courseBody, req.body, 'Invalid course');
  const { branchId } = await trainingCourseService.save(req, await moduleAccess(req), input, id);
  return saved(req, 'updated', id, branchId);
}));

const rawCover = express.raw({ type: () => true, limit: MAX_COVER_BYTES });
const coverBody: RequestHandler = (req, res, next) => rawCover(req, res, (error?: unknown) => {
  next((error as { type?: string } | undefined)?.type === 'entity.too.large' ? new AppError(COVER_TOO_LARGE, 413) : error);
});
router.put('/training/courses/:id/cover', coverBody, reply(async (req) => {
  const id = courseId(req);
  const { branchId } = await trainingCoverService.set(await moduleAccess(req), id, req.body);
  return saved(req, 'updated', id, branchId);
}));
router.delete('/training/courses/:id/cover', reply(async (req) => {
  const id = courseId(req);
  const { branchId } = await trainingCoverService.remove(await moduleAccess(req), id);
  return saved(req, 'updated', id, branchId);
}));
// Not module-gated: self-service staff may read their own row.
router.get('/training/courses/:id/learners', reply(async (req) => {
  const query = parse(learnerQuery, req.query, 'Invalid learner query');
  return trainingService.learners(await getModuleAccess(req, 'training'), courseId(req), query);
}));
router.get('/training/courses/:id/eligible', reply(async (req) => trainingEnrollmentService.eligible(await moduleAccess(req), courseId(req))));
router.post('/training/courses/:id/enroll', reply(async (req) => {
  const input = parse(enrollBody, req.body, 'Invalid enrollment');
  const id = courseId(req);
  const { branchId, ...result } = await trainingEnrollmentService.enroll(await moduleAccess(req), id, input);
  if (result.enrolled) await recordRouterService.audit(req, 'training', 'training_courses', 'updated', id, branchId);
  return result;
}));

export const trainingController = router;
