import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../middleware/validation/validate.middleware.js';
import { workingOutsideController } from '../controllers/working-outside.controller.js';
import { ListOutsideSchema, CreateOutsideSchema, CheckInSchema, CheckOutSchema } from '../validators/working-outside.validator.js';

const router = Router();
router.use(authenticate);

router.get('/',           validateQuery(ListOutsideSchema), workingOutsideController.list);
router.post('/',          validateBody(CreateOutsideSchema), workingOutsideController.create);
router.post('/check-in',  validateBody(CheckInSchema),      workingOutsideController.checkIn);
router.post('/check-out', validateBody(CheckOutSchema),     workingOutsideController.checkOut);
router.delete('/:id',                                       workingOutsideController.delete);

export const workingOutsideRoutes = router;
