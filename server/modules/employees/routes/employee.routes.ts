import { Router } from 'express';
import { z } from 'zod';
import { employeeController } from '../controllers/employee.controller.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { CreateEmployeeSchema } from '../validators/employee.validator.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { cacheResponse } from '../../../middleware/cache.middleware.js';
import { employeeMutationRoutes } from './employee-mutations.routes.js';
import { employeeFieldRoutes } from './employee-fields.routes.js';
import { employeeProfileController } from '../controllers/employee-profile.controller.js';
import { employeeRateItemRoutes } from './employee-rate-items.routes.js';

const router = Router();

router.use(authenticate);
router.use(employeeFieldRoutes);
router.use(employeeRateItemRoutes);
router.use(employeeMutationRoutes);

// Not cached: responses depend on the caller (cache keys are per branch, not per user).
router.get('/', employeeController.list);
router.get('/directory', employeeController.directory);
router.get('/me/profile-data', employeeProfileController.get);
router.get('/manager-names', employeeController.managerNames);
router.post('/import', validateBody(z.object({ employees: z.array(z.record(z.string(), z.unknown())).min(1).max(500) }).strict()), employeeController.importEmployees);
router.get('/:id/profile-relations', employeeController.profileRelations);
router.get('/directory-metadata', cacheResponse(120), employeeController.directoryMetadata);
router.get('/assets/catalog', employeeController.assetCatalog);
router.get('/:id/assets', employeeController.assets);
router.get('/approval-options', employeeController.approvalOptions);
router.get('/me', employeeController.currentMe);
router.get('/:id', employeeController.getById);
router.patch('/:id/status', employeeController.updateStatus);
router.post('/', validateBody(CreateEmployeeSchema), employeeController.create);

export const employeeRoutes = router;
