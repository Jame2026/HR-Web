import { Router } from 'express';
import { leaveSettingsDataController } from '../controllers/leave-settings-data.controller.js';

const router = Router();
router.get('/leave-types/settings', leaveSettingsDataController.listTypes);
router.put('/leave-types', leaveSettingsDataController.saveType);
router.post('/leave-types/prorate-preview', leaveSettingsDataController.previewProrate);
router.get('/leave-type-policies', leaveSettingsDataController.listPolicies);
router.get('/leave-entitlement-rules', leaveSettingsDataController.listRules);
router.put('/leave-entitlement-rules', leaveSettingsDataController.saveRule);
router.post('/leave-entitlement-rules/:id/toggle', leaveSettingsDataController.toggleRule);
router.delete('/leave-entitlement-rules/:id', leaveSettingsDataController.deleteRule);

export const leaveSettingsRoutes = router;
