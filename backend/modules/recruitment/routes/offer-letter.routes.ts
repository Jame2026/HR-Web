import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { offerLetterController } from '../controllers/offer-letter.controller.js';
import { CreateOfferSchema, OfferDecisionSchema, OfferListSchema, UpdateOfferSchema } from '../validators/offer-letter.validator.js';

const router = Router();
router.use(authenticate);
router.get('/', validateQuery(OfferListSchema), offerLetterController.list);
router.post('/', validateBody(CreateOfferSchema), offerLetterController.create);
router.get('/:id', offerLetterController.get);
router.patch('/:id', validateBody(UpdateOfferSchema), offerLetterController.update);
router.post('/:id/decision', validateBody(OfferDecisionSchema), offerLetterController.decide);
router.post('/:id/restore', offerLetterController.restore);
router.delete('/:id', offerLetterController.remove);

export const offerLetterRoutes = router;
