import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { documentController } from '../controllers/document.controller.js';
const router=Router(); router.use(authenticate);
router.post('/',documentController.create); router.patch('/:id',documentController.update); router.delete('/:id',documentController.remove);
export const documentRoutes=router;
