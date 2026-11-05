import { Router } from 'express';
import { organizationController } from '../../controllers/organization.controller.js';

const router = Router();
router.use(organizationController);

export const organizationRoutes = router;
