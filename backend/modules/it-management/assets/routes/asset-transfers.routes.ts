import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { itAssetController } from '../controllers/it-asset.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', (req, res, next) => itAssetController.changeStatus(req, res, next));
router.patch('/:eventId', (req, res, next) => itAssetController.editStatusChange(req, res, next));
router.delete('/:eventId', (req, res, next) => itAssetController.deleteStatusChange(req, res, next));
export const assetTransferRoutes = router;
