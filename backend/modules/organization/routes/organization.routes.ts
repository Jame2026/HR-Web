import { Router } from 'express';
import { organizationController } from '../controllers/organization.controller.js';
import { organizationWorkSiteRoutes } from './organization-work-sites.routes.js';

import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { createOrganizationBranch } from './organization-configuration.routes.js';

const router = Router();
router.post('/branches', authenticate, createOrganizationBranch);
router.use(organizationController);
router.use(organizationWorkSiteRoutes);

export const organizationRoutes = router;
