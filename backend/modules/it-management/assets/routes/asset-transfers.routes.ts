import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { assetTransfersController } from '../controllers/asset-transfers.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', assetTransfersController.createAssetTransfer);
router.patch('/:id', assetTransfersController.updateAssetTransfer);
router.delete('/:id', assetTransfersController.deleteAssetTransfer);
export const assetTransferRoutes = router;
