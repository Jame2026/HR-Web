import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { listAssetAssignments, createAssetAssignments, returnAssetAssignment } from '../controllers/asset-assignments.controller.js';
import { changeAssetRecord } from '../controllers/it-asset-record.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', listAssetAssignments);
router.get('/:id', listAssetAssignments);
router.post('/', createAssetAssignments);
router.patch('/:id', changeAssetRecord);
router.delete('/:id', changeAssetRecord);
router.post('/:id/return', returnAssetAssignment);
export const assetAssignmentRoutes = router;
