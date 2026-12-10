import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { workingOutsideController } from '../controllers/working-outside.controller.js';
import { ListOutsideSchema, CreateOutsideSchema, CheckInSchema, CheckOutSchema } from '../validators/working-outside.validator.js';

const router = Router();
router.use(authenticate);

router.get('/',           validateQuery(ListOutsideSchema), workingOutsideController.list);
router.post('/',          validateBody(CreateOutsideSchema), workingOutsideController.create);
router.post('/check-in',  validateBody(CheckInSchema),      workingOutsideController.checkIn);
router.post('/check-out', validateBody(CheckOutSchema),     workingOutsideController.checkOut);
// Retired: multi-day attendance fill read outside work from the legacy `tasks` table. Check-in and
// check-out now write attendance directly, and overnight sessions go to HR. Kept so older clients
// that still call it get a harmless "nothing changed".
router.post('/sync-attendance', (_req, res) => res.json({ success: true, data: { changed: false } }));
router.delete('/:id',                                       workingOutsideController.delete);

export const workingOutsideRoutes = router;
