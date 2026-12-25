import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { leaveBulkLimiter, leaveCalculateLimiter, leaveWriteLimiter } from '../middleware/leave-rate-limit.middleware.js';
import { leaveRequestMutationController } from '../controllers/leave-request-mutation.controller.js';

const router = Router();
const uuid = z.uuid();
const createSchema = z.object({
  employee_id: uuid, leave_type: z.string().trim().min(1).max(100), start_date: z.iso.date(), end_date: z.iso.date(),
  days: z.number().positive().max(366), reason: z.string().max(2000).default(''), status: z.enum(['pending', 'approved', 'recorded']).default('pending'),
  period: z.enum(['daily', 'hourly', 'half']).optional(),
  start_minute: z.number().int().min(0).max(1439).optional(), end_minute: z.number().int().min(0).max(1439).optional(),
}).strict().refine((value) => value.start_date <= value.end_date, { message: 'start_date must not be after end_date', path: ['end_date'] });
const idsSchema = z.object({ ids: z.array(uuid).min(1).max(500) }).strict();
const deleteReason = z.string({ error: 'A delete reason is required' }).trim().min(1, 'A delete reason is required').max(2000);
const deleteSchema = z.object({ reason: deleteReason }).strict();
const bulkDeleteSchema = idsSchema.extend({ reason: deleteReason });

router.post('/calculate', leaveCalculateLimiter, leaveRequestMutationController.calculate);
router.post('/', leaveWriteLimiter, validateBody(createSchema), leaveRequestMutationController.create);
router.post('/bulk-delete', leaveBulkLimiter, validateBody(bulkDeleteSchema), leaveRequestMutationController.bulkDelete);
router.post('/bulk-approve', leaveBulkLimiter, validateBody(idsSchema), leaveRequestMutationController.bulkApprove);
router.post('/:id/cancel', leaveWriteLimiter, validateBody(z.object({ reason: z.string().trim().max(2000).default('') }).strict()), leaveRequestMutationController.cancel);
router.delete('/:id', leaveWriteLimiter, validateBody(deleteSchema), leaveRequestMutationController.delete);

export const leaveRequestRoutes = router;
