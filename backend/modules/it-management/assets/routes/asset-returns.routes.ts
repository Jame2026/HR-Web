import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { assetHandoversController } from '../controllers/asset-handovers.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', (req, res, next) => assetHandoversController.returnAssets(req, res, next));
export const assetReturnRoutes = router;
