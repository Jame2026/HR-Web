import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { holidayController } from '../controllers/holiday.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', holidayController.list);
router.get('/employee-count', holidayController.employeeCount);
router.get('/types', holidayController.listTypes);
router.post('/types/defaults', holidayController.createDefaultTypes);
router.post('/types', holidayController.createType);
router.put('/types/:id', holidayController.updateType);
router.delete('/types/:id', holidayController.deleteType);
router.put('/sync', holidayController.sync);
router.post('/copy-year', holidayController.copyYear);
router.delete('/year/:year', holidayController.deleteYear);
router.post('/', holidayController.create);
router.put('/:id', holidayController.update);
router.delete('/:id', holidayController.delete);

export const holidaysRoutes = router;
