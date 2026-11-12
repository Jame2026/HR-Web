import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { scheduleTemplateController } from '../controllers/schedule-template.controller.js';

/** Attendance settings and schedule-template APIs, mounted at /attendance. */
const router = Router();
// Mounted inside the attendance router, which authenticates every request.

const uuid = z.string().uuid();
router.get('/settings/:key', scheduleTemplateController.getSetting);
router.put('/settings/:key', validateBody(z.object({ value: z.array(z.unknown()).max(5000) }).strict()), scheduleTemplateController.saveSetting);
router.get('/schedule-template-names', scheduleTemplateController.listTemplateNames);
router.get('/employees/:employeeId/schedule-template', scheduleTemplateController.getEmployeeTemplate);
router.put('/employees/:employeeId/schedule-template', scheduleTemplateController.setEmployeeTemplate);
router.get('/schedule-templates', scheduleTemplateController.listTemplates);
router.get('/schedule-template-assignments', scheduleTemplateController.listAssignments);
router.put('/schedule-templates/:id/assignments', validateBody(z.object({ employeeIds: z.array(uuid).max(5000) }).strict()), scheduleTemplateController.replaceAssignments);
router.delete('/schedule-templates/:id', scheduleTemplateController.deleteTemplate);
router.get('/schedule-matrix', scheduleTemplateController.scheduleMatrix);
router.get('/my-records', scheduleTemplateController.myRecords);
router.get('/my-shifts', scheduleTemplateController.myShifts);

export const scheduleTemplateRoutes = router;
