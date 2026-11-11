import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { itTicketController } from '../controllers/it-ticket.controller.js';

const router = Router();
router.use(authenticate);
router.post('/', itTicketController.create);
router.patch('/:id/status', itTicketController.setStatus);
router.delete('/:id', itTicketController.remove);
export const itTicketRoutes = router;
