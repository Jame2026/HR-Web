import { Router } from 'express';
import { organizationController } from '../controllers/organization.controller.js';
import { organizationWorkSiteRoutes } from './organization-work-sites.routes.js';

const router = Router();
router.use(organizationController);
router.use(organizationWorkSiteRoutes);

export const organizationRoutes = router;
