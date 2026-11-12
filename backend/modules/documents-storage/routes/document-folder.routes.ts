import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { documentFolderController } from '../controllers/document-folder.controller.js';
const router = Router();
router.use(authenticate);
router.post('/', (req, res, next) => documentFolderController.create(req, res, next));
router.patch('/:id', (req, res, next) => documentFolderController.update(req, res, next));
router.delete('/:id', (req, res, next) => documentFolderController.remove(req, res, next));
export const documentFolderRoutes = router;
