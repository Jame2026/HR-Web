import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { recycleBinController } from '../controllers/recycle-bin.controller.js';

/** Recycle-bin listing, restore, and permanent-delete endpoints. */
const router = Router();
router.use(authenticate);
router.get('/', recycleBinController.list);
router.get('/:table/:id', recycleBinController.detail);
router.post('/:table/:id/restore', recycleBinController.restore);
router.delete('/:table/:id', recycleBinController.purge);

export const recycleBinRoutes = router;
