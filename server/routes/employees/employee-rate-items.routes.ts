import { Router } from 'express';
import { employeeRateItemController } from '../../controllers/employee-rate-item.controller.js';

const router = Router();
router.get('/rate-items', employeeRateItemController.list);
router.post('/rate-items', employeeRateItemController.create);
router.patch('/rate-items/:id', employeeRateItemController.update);
router.delete('/rate-items/:id', employeeRateItemController.remove);

export const employeeRateItemRoutes = router;
