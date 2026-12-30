import { Router } from 'express';
import { referenceController } from '../controllers/reference.controller.js';
import { shiftRoutes } from '../../../attendance/routes/shifts.routes.js';
import { leaveSettingsRoutes } from '../../../leave/routes/leave-settings.routes.js';
import { cacheResponse } from '../../../../middleware/cache.middleware.js';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { validateBody } from '../../../../middleware/validation.middleware.js';
import { z } from 'zod';
import { canReadRequests } from '../../../approval-flows/services/request-access.js';
import { prisma } from '../../../../config/database.js';

const router = Router();
const label = z.string().trim().min(1).max(256);
const stepSchema = z.object({
  id: label, flowType: label, description: label,
  step: z.number().int().min(1).max(100),
  condition: z.string().max(100), flowTitle: z.string().max(256),
  displayInPrint: z.boolean(),
  employeeId: z.uuid().optional(),
}).loose().superRefine((step, ctx) => {
  if (step.flowType === 'Employee' && !step.employeeId) {
    ctx.addIssue({ code: 'custom', path: ['employeeId'], message: 'Select an employee for this approval step' });
  }
});
const stringList = z.array(label).max(100);
const flowSchema = z.object({
  id: label, unit_id: label, unit_name: label, is_site: z.boolean().optional(),
  flow_name: z.string().max(256).optional(), steps: z.array(stepSchema).max(100),
  apply_to: z.record(z.string(), z.unknown()).optional(), updated_at: z.string().optional(),
}).strict();
const groupSchema = z.object({
  id: label, flow_name: label, sort_order: z.number().int().min(0).max(10000),
  business_units: stringList.optional(), sites: stringList, departments: stringList,
  positions: stringList, employee_types: stringList, steps: z.array(stepSchema).max(100),
  updated_at: z.string().optional(),
}).strict();

const requireGlobalAdmin = referenceController.requireGlobalAdmin;

// Master data accessible across authenticated sessions
router.use(authenticate);
router.get('/leave-record-viewers/me', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, no-store').json({ success: true, data: await canReadRequests(prisma, 'leave', req.user?.employeeId) });
  } catch (error) { next(error); }
});
router.get('/work-schedule-settings', referenceController.getWorkScheduleSettings);
router.get('/leave-hr-reviewers', referenceController.getLeaveHrReviewerSetting);
router.put('/leave-hr-reviewers', validateBody(z.object({
  ids: z.array(z.string().trim().min(1).max(128)).max(100),
  names: z.array(z.string().trim().min(1).max(256)).max(100),
}).strict()), requireGlobalAdmin, referenceController.setLeaveHrReviewerSetting);
router.get('/my-role-branch', referenceController.getMyRoleBranch);
router.get('/my-role', referenceController.getMyRole);
router.get('/biometric-devices', referenceController.getBiometricDeviceReferences);
router.use('/managed-shifts', shiftRoutes);
router.use(leaveSettingsRoutes);
router.post('/resolve-user-ids', referenceController.resolveUserIds);

// 1. Branches & Locations (Cached 24h)
router.get('/branches', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getBranches);
router.get('/work-locations', (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}, referenceController.getWorkLocations);
router.post('/work-locations', referenceController.createWorkLocation);
router.put('/work-locations/:id', referenceController.updateWorkLocation);
router.post('/work-locations/:id/default', referenceController.setDefaultWorkLocation);
router.delete('/work-locations/:id', referenceController.deleteWorkLocation);
const scheduleSettingsBody = validateBody(z.object({
  settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).refine((settings) => Object.keys(settings).length > 0, 'At least one setting is required'),
}).strict());
router.put('/branches/:id/schedule', scheduleSettingsBody, requireGlobalAdmin, referenceController.updateScheduleSettings);
router.put('/branches/:id/profile', requireGlobalAdmin, referenceController.updateBranchProfile);
router.put('/work-locations/:id/schedule', scheduleSettingsBody, requireGlobalAdmin, referenceController.updateScheduleSettings);
router.put('/branches/:id/working-hours', validateBody(z.object({
  work_start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  work_end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  break_start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  break_end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  is_four_punch_enabled: z.boolean(), late_grace_minutes: z.number().int().min(0).max(1440), early_leave_grace_minutes: z.number().int().min(0).max(1440),
  morning_check_in_start: z.string(), morning_check_in_end: z.string(), morning_check_out_start: z.string(), morning_check_out_end: z.string(),
  afternoon_check_in_start: z.string(), afternoon_check_in_end: z.string(), afternoon_check_out_start: z.string(), afternoon_check_out_end: z.string(),
  auto_checkout_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), is_auto_checkout_enabled: z.boolean(),
}).strict()), requireGlobalAdmin, referenceController.saveBranchWorkingHours);

// 2. Departments & Divisions (Cached 12h)
router.get('/departments', cacheResponse({ ttlSeconds: 43200, isPrivate: false }), referenceController.getDepartments);
router.get('/positions', referenceController.getPositions);
router.get('/employee-types', referenceController.getEmployeeTypes);
router.get('/employee-levels', referenceController.getEmployeeLevels);
router.get('/contract-types', referenceController.getContractTypes);
router.get('/job-statuses', referenceController.getJobStatuses);
// Job statuses are shared by every company.
router.post('/job-statuses', requireGlobalAdmin, referenceController.createJobStatus);
router.put('/job-statuses/:id', requireGlobalAdmin, referenceController.updateJobStatus);
router.delete('/job-statuses/:id', requireGlobalAdmin, referenceController.deleteJobStatus);
router.get('/divisions', cacheResponse({
  ttlSeconds: 43200,
  cdnTtlSeconds: 0,
  staleWhileRevalidateSeconds: 0,
  isPrivate: true,
}), referenceController.getDivisions);

// 3. Holidays & Leave Types (Cached 24h)
router.get('/leave-types', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getLeaveTypes);
router.delete('/leave-types/:id', requireGlobalAdmin, referenceController.deleteLeaveType);
router.get('/leave-approval-flows', referenceController.getLeaveApprovalFlows);
router.put('/leave-approval-flows', validateBody(flowSchema), referenceController.upsertLeaveApprovalFlow);
router.get('/leave-approval-groups', referenceController.getLeaveApprovalGroups);
router.put('/leave-approval-groups', requireGlobalAdmin, validateBody(groupSchema), referenceController.upsertLeaveApprovalGroup);
router.delete('/leave-approval-groups/:id', requireGlobalAdmin, referenceController.deleteLeaveApprovalGroup);
router.get('/holidays', cacheResponse({ ttlSeconds: 86400, isPrivate: false }), referenceController.getHolidays);

// 4. Shifts (Cached 6h)
router.get('/shifts', cacheResponse({ ttlSeconds: 21600, isPrivate: false }), referenceController.getShifts);

export const referenceRoutes = router;
