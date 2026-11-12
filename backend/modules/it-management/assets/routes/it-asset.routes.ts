import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { validateBody } from '../../../../middleware/validation.middleware.js';
import { itAssetController } from '../controllers/it-asset.controller.js';
import { itAssetSchema } from '../../validators/it-asset.validator.js';

const router = Router();
router.use(authenticate);
router.post('/', validateBody(itAssetSchema), (req, res, next) => itAssetController.create(req, res, next));
router.post('/assign-by-tags', (req, res, next) => itAssetController.assignByTags(req, res, next));
router.patch('/:id', validateBody(itAssetSchema.partial()), (req, res, next) => itAssetController.update(req, res, next));
router.delete('/:id', (req, res, next) => itAssetController.remove(req, res, next));
export const itAssetRoutes = router;
