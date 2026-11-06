import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { employeeShiftController } from '../../modules/employees/controllers/employee-shift.controller.js';
import { shiftController } from '../../controllers/shift.controller.js';

/** Shift scheduling endpoints mounted at /reference/managed-shifts. */
const router = Router();
router.use(authenticate);

router.get('/employee/:employeeId', employeeShiftController.get);
router.put('/employee/:employeeId/assignment', shiftController.setEmployeeAssignment);
router.get('/', shiftController.list);
router.post('/', shiftController.create);
router.post('/bulk-delete', shiftController.bulkDelete);
router.post('/copy-week', shiftController.copyWeek);
router.delete('/assignments/:assignmentId', shiftController.deleteAssignment);
router.patch('/:shiftId', shiftController.update);
router.delete('/:shiftId', shiftController.delete);
router.post('/:shiftId/assignments', shiftController.addAssignments);

export const shiftRoutes = router;
