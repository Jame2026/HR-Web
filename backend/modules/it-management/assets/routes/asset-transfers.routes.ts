import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { assetTransfersController } from '../controllers/asset-transfers.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', (req, res, next) => assetTransfersController.create(req, res, next));
router.patch('/:id', (req, res, next) => assetTransfersController.update(req, res, next));
router.delete('/:id', (req, res, next) => assetTransfersController.remove(req, res, next));
export const assetTransferRoutes = router;
