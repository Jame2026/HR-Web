import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { scheduleTemplateController } from '../controllers/schedule-template.controller.js';
const router = Router();

const uuid = z.uuid();

const scheduleTemplateList = z.object({
  value: z.array(z.object({
    id: z.string().min(1).max(200),
    title: z.string().max(200).optional(),
    status: z.enum(['Active', 'Disabled']).optional(),
    assigned_employee_ids: z.array(z.string().min(1)).max(5000).optional(),
  }).loose()).max(5000),
}).strict();

router.get('/settings/:key', scheduleTemplateController.getSetting);
router.put(
  '/settings/:key',
  (req, res, next) => (req.params.key === 'schedule_templates' ? validateBody(scheduleTemplateList)(req, res, next) : next()),
  scheduleTemplateController.saveSetting,
);
router.get('/schedule-template-names', scheduleTemplateController.listTemplateNames);
router.get('/employees/:employeeId/schedule-template', scheduleTemplateController.getEmployeeTemplate);
router.put('/employees/:employeeId/schedule-template', scheduleTemplateController.setEmployeeTemplate);
router.get('/schedule-templates', scheduleTemplateController.listTemplates);
router.get('/schedule-template-assignments', scheduleTemplateController.listAssignments);
router.put(
  '/schedule-templates/:id/assignments',
  validateBody(z.object({
    employeeIds: z.array(uuid).max(5000),
    effectiveFrom: z.iso.date().optional(),
    effectiveTo: z.iso.date().nullable().optional(),
  }).strict()),
  scheduleTemplateController.replaceAssignments,
);
router.put('/schedule-templates/:id/status', validateBody(z.object({ status: z.enum(['Active', 'Disabled']) }).strict()), scheduleTemplateController.setTemplateStatus);
router.delete('/schedule-templates/:id', scheduleTemplateController.deleteTemplate);
router.get('/schedule-matrix', scheduleTemplateController.scheduleMatrix);
router.put('/schedule-matrix/override', scheduleTemplateController.setScheduleOverride);
router.get('/my-records', scheduleTemplateController.myRecords);
router.get('/my-shifts', scheduleTemplateController.myShifts);

export const scheduleTemplateRoutes = router;
