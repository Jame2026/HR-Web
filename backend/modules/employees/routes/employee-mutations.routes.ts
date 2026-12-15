import { Router } from 'express';
import { employeeMutationController } from '../controllers/employee-mutation.controller.js';
import { employeeBulkDeleteController } from '../controllers/employee-bulk-delete.controller.js';
import { employeeDuplicateController } from '../controllers/employee-duplicate.controller.js';

const router = Router();
router.post('/bulk-delete', employeeBulkDeleteController.delete);

router.post('/duplicate-check', employeeDuplicateController.check);

router.put('/:id', employeeMutationController.update);

export const employeeMutationRoutes = router;
