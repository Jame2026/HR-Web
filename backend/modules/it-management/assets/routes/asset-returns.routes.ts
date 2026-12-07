import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { itAssetController } from '../controllers/it-asset.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', (req, res, next) => itAssetController.batch(req, res, next, true));
export const assetReturnRoutes = router;
