import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import {
  approvalDecisionLimiter,
  approvalPreviewLimiter,
  approvalSearchLimiter,
  approvalSettingsLimiter,
  requireGlobalSuperAdmin,
} from '../middleware/approval-flow.middleware.js';
import * as config from '../controllers/approval-flow.controller.js';
import * as reviews from '../controllers/approval-review.controller.js';

export const approvalFlowRoutes = Router();
approvalFlowRoutes.use(authenticate);

approvalFlowRoutes.get('/settings', requireGlobalSuperAdmin, approvalSettingsLimiter, config.settings);
approvalFlowRoutes.get('/request-access/me', config.myAccess);
approvalFlowRoutes.get('/request-access', requireGlobalSuperAdmin, config.listAccess);
approvalFlowRoutes.put('/request-access', requireGlobalSuperAdmin, config.updateAccess);
approvalFlowRoutes.post('/modules', requireGlobalSuperAdmin, config.registerModule);
approvalFlowRoutes.post('/modules/bulk', requireGlobalSuperAdmin, config.registerModules);
approvalFlowRoutes.put('/modules/:code', requireGlobalSuperAdmin, config.renameModule);
approvalFlowRoutes.delete('/modules/:code', requireGlobalSuperAdmin, config.removeModule);
approvalFlowRoutes.get('/employees', requireGlobalSuperAdmin, approvalSearchLimiter, config.employees);
approvalFlowRoutes.post('/flows', requireGlobalSuperAdmin, config.createFlow);
approvalFlowRoutes.put('/flows/:id', requireGlobalSuperAdmin, config.updateFlow);
approvalFlowRoutes.put('/flows/:id/steps', requireGlobalSuperAdmin, config.updateSteps);
approvalFlowRoutes.delete('/flows/:id', requireGlobalSuperAdmin, config.deleteFlow);
approvalFlowRoutes.post('/assignments', requireGlobalSuperAdmin, config.createAssignment);
approvalFlowRoutes.post('/assignments/bulk', requireGlobalSuperAdmin, config.createAssignments);
approvalFlowRoutes.put('/assignments/:id', requireGlobalSuperAdmin, config.updateAssignment);
approvalFlowRoutes.delete('/assignments/:id', requireGlobalSuperAdmin, config.deleteAssignment);
approvalFlowRoutes.get('/preview', approvalPreviewLimiter, reviews.preview);
approvalFlowRoutes.get('/reviews/:id', reviews.review);
approvalFlowRoutes.post('/reviews/:id/decisions', approvalDecisionLimiter, reviews.decide);
