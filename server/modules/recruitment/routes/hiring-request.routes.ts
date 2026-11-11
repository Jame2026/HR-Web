import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { hiringRequestController } from '../controllers/hiring-request.controller.js';
import { CreateHiringRequestSchema, HiringRequestAssignmentSchema, HiringRequestDecisionSchema, HiringRequestListSchema, UpdateHiringRequestSchema } from '../validators/hiring-request.validator.js';

const router = Router();
router.use(authenticate);
router.get('/', validateQuery(HiringRequestListSchema), hiringRequestController.list);
router.post('/', validateBody(CreateHiringRequestSchema), hiringRequestController.create);
router.get('/:id', hiringRequestController.get);
router.patch('/:id', validateBody(UpdateHiringRequestSchema), hiringRequestController.update);
router.patch('/:id/assignment', validateBody(HiringRequestAssignmentSchema), hiringRequestController.assign);
router.post('/:id/decision', validateBody(HiringRequestDecisionSchema), hiringRequestController.decide);
router.delete('/:id', hiringRequestController.remove);

export const hiringRequestRoutes = router;
