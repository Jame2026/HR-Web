import { Router } from 'express';
import { referenceController } from '../controllers/reference.controller.js';
import { cacheResponse } from '../middleware/cache.middleware.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

// Master data accessible across authenticated sessions
router.use(authenticate);
router.get('/work-schedule-settings', referenceController.getWorkScheduleSettings);
router.get('/leave-hr-reviewers', referenceController.getLeaveHrReviewerSetting);
router.get('/my-role-branch', referenceController.getMyRoleBranch);
router.get('/my-role', referenceController.getMyRole);
router.get('/biometric-devices', referenceController.getBiometricDeviceReferences);
router.get('/managed-shifts', referenceController.getManagedShifts);
router.post('/resolve-user-ids', referenceController.resolveUserIds);
router.post('/managed-shifts', referenceController.createManagedShift);
router.patch('/managed-shifts/:shiftId', referenceController.updateManagedShift);
router.delete('/managed-shifts/:shiftId', referenceController.deleteManagedShift);
router.post('/managed-shifts/bulk-delete', referenceController.bulkDeleteManagedShifts);
router.post('/managed-shifts/copy-week', referenceController.copyManagedShiftWeek);
router.post('/managed-shifts/:shiftId/assignments', referenceController.assignManagedShiftEmployees);
router.delete('/managed-shifts/assignments/:assignmentId', referenceController.removeManagedShiftAssignment);

// 1. Branches & Locations (Cached 24h)
router.get('/branches', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getBranches);
router.get('/work-locations', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getWorkLocations);

// 2. Departments & Divisions (Cached 12h)
router.get('/departments', cacheResponse({ ttlSeconds: 43200, isPrivate: false }), referenceController.getDepartments);
router.get('/divisions', cacheResponse({ ttlSeconds: 43200, isPrivate: false }), referenceController.getDivisions);

// 3. Holidays & Leave Types (Cached 24h)
router.get('/leave-types', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getLeaveTypes);
router.delete('/leave-types/:id', referenceController.deleteLeaveType);
router.get('/leave-approval-flows', referenceController.getLeaveApprovalFlows);
router.put('/leave-approval-flows', referenceController.upsertLeaveApprovalFlow);
router.get('/leave-approval-groups', referenceController.getLeaveApprovalGroups);
router.put('/leave-approval-groups', referenceController.upsertLeaveApprovalGroup);
router.delete('/leave-approval-groups/:id', referenceController.deleteLeaveApprovalGroup);
router.get('/holidays', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getHolidays);

// 4. Shifts (Cached 6h)
router.get('/shifts', cacheResponse({ ttlSeconds: 21600, isPrivate: false }), referenceController.getShifts);

export const referenceRoutes = router;
