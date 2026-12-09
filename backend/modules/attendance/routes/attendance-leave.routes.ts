import { Router } from 'express';
import { z } from 'zod';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import {
  leaveTypeOptions, loadHolidayDates, loadLeaveIndex,
} from '../services/attendance-leave-calendar.js';
import { todayInTimeZone } from '../../leave/leave-calendar.js';

const router = Router();

const windowSchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  employeeId: z.uuid().optional(),
}).strict();

router.get('/leave-calendar', async (req, res, next) => {
  try {
    const query = windowSchema.safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid leave calendar parameters', z.flattenError(query.error));

    const access = await getModuleAccess(req, 'attendance');
    const today = todayInTimeZone();
    const from = query.data.from ?? today;
    const to = query.data.to ?? from;
    if (to < from) throw new ValidationError('The end date cannot be before the start date');
    let employeeIds: string[];
    if (query.data.employeeId) {
      const own = query.data.employeeId === access.employeeId;
      const allowed = access.global || own || (access.branchId && !access.employeeId);
      if (!allowed) throw new ForbiddenError('You cannot view leave for this employee');
      employeeIds = [query.data.employeeId];
    } else if (access.global || access.branchId) {
      employeeIds = access.employeeId ? [access.employeeId] : [];
    } else if (access.employeeId) {
      employeeIds = [access.employeeId];
    } else {
      return res.json({ success: true, data: { today, days: [], types: [] } });
    }

    const holidayDates = await loadHolidayDates(from, to, access.branchId ?? null);
    const index = employeeIds.length
      ? await loadLeaveIndex({ employeeIds, from, to, holidayDates, today })
      : null;

    return res.json({
      success: true,
      data: {
        today,
        days: index?.today() ?? [],
        types: await leaveTypeOptions(),
      },
    });
  } catch (error) { next(error); }
});
router.get('/leave-type-options', async (_req, res, next) => {
  try {
    return res.json({ success: true, data: await leaveTypeOptions() });
  } catch (error) { next(error); }
});

export const attendanceLeaveRoutes = router;
