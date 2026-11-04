import { routeParam } from '../utils/route-param.js';
import { Router } from 'express';
import { z } from 'zod';
import { employeeController } from '../controllers/employee.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CreateEmployeeSchema } from '../validators/employee.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { cacheResponse } from '../middleware/cache.middleware.js';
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
<<<<<<< HEAD
router.patch('/:id/status', employeeController.updateStatus);
=======
router.patch('/:id/status', validateBody(z.object({ status: z.enum(['active', 'inactive', 'suspended']) }).strict()), async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(routeParam(req.params.id)).success) throw new ValidationError('Invalid employee ID');
    const access = await requireModuleAccess(req, 'employees');
    await prisma.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id: routeParam(req.params.id), deleted_at: null }, select: { id: true, branch_id: true, status: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: false });
      const updated = await tx.employees.updateMany({
        where: { id: employee.id, branch_id: employee.branch_id, status: employee.status, deleted_at: null },
        data: { status: req.body.status },
      });
      if (updated.count !== 1) throw new ConflictError('Employee changed; refresh and try again');
      await tx.audit_logs.create({ data: {
        module: 'employees', action: 'updated', entity_type: 'employee', entity_id: employee.id,
        branch_id: employee.branch_id, actor_name: req.user?.email || req.user!.id,
        actor_role: req.user?.role || 'Staff', description: `Changed employee status from ${employee.status} to ${req.body.status}`,
      } });
    });
    return res.json({ success: true, data: { id: routeParam(req.params.id), status: req.body.status } });
  } catch (error) { next(error); }
});
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
router.post('/', validateBody(CreateEmployeeSchema), employeeController.create);

export const employeeRoutes = router;
