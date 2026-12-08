import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { adminRolesController } from '../controllers/admin-roles.controller.js';

const router = Router();
router.use(authenticate);
router.get('/app-roles', adminRolesController.listRoles);
router.post('/app-roles', adminRolesController.createRole);
router.put('/app-roles/:id', adminRolesController.updateRole);
router.put('/app-roles/:id/permissions', adminRolesController.updatePermissions);
router.delete('/app-roles/:id', adminRolesController.deleteRole);
router.get('/assignments', adminRolesController.listAssignments);
router.get('/password-reset-requests', adminRolesController.listPasswordResetRequests);
router.delete('/password-reset-requests/:id', adminRolesController.deletePasswordResetRequest);

export const adminRolesRoutes = router;
