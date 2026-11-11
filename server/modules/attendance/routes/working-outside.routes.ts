import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody, validateQuery } from '../../../middleware/validation/validate.middleware.js';
import { workingOutsideController } from '../controllers/working-outside.controller.js';
import { syncOutsideWorkAttendance } from '../services/outside-work-attendance.service.js';
import { cacheService } from '../../../services/cache.service.js';
import { prisma } from '../../../config/database.js';
import { ForbiddenError } from '../../../utils/http-error.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ListOutsideSchema, CreateOutsideSchema, CheckInSchema, CheckOutSchema } from '../validators/working-outside.validator.js';

const router = Router();
router.use(authenticate);

router.get('/',           validateQuery(ListOutsideSchema), workingOutsideController.list);
router.post('/',          validateBody(CreateOutsideSchema), workingOutsideController.create);
router.post('/check-in',  validateBody(CheckInSchema),      workingOutsideController.checkIn);
router.post('/check-out', validateBody(CheckOutSchema),     workingOutsideController.checkOut);
router.post('/sync-attendance', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'working-outside');
    let employeeId = access.employeeId;
    if (!employeeId && req.user?.email) {
      const employee = await prisma.employees.findFirst({ where: { email: { equals: req.user.email, mode: 'insensitive' }, deleted_at: null }, select: { id: true } });
      employeeId = employee?.id ?? null;
    }
    if (!employeeId) throw new ForbiddenError('No employee record is linked to this account');
    const changed = await syncOutsideWorkAttendance(employeeId);
    if (changed) cacheService.invalidatePrefix('attendance:');
    return res.json({ success: true, data: { changed } });
  } catch (error) { next(error); }
});
router.delete('/:id',                                       workingOutsideController.delete);

export const workingOutsideRoutes = router;
