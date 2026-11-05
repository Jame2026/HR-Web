import { Router } from 'express';
import { employeeMutationController } from '../../controllers/employee-mutation.controller.js';
import { employeeBulkDeleteController } from '../../controllers/employee-bulk-delete.controller.js';
import { employeeDuplicateController } from '../../controllers/employee-duplicate.controller.js';

/** Employee updates, mounted inside the employee router (which already authenticates). */
const router = Router();
router.post('/bulk-delete', employeeBulkDeleteController.delete);

/** Returns the names of other employees already using an email or phone; used by forms before saving. */
router.post('/duplicate-check', employeeDuplicateController.check);

router.patch('/:id', employeeMutationController.update);

export const employeeMutationRoutes = router;
