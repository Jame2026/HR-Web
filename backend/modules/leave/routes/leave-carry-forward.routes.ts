import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { prisma } from '../../../config/database.js';
import { ForbiddenError } from '../../../utils/http-error.js';
import { leaveRolloverLimiter } from '../middleware/leave-rate-limit.middleware.js';
import { leaveCarryForwardController } from '../controllers/leave-carry-forward.controller.js';
import { annualLeaveRolloverService } from '../services/annual-leave-rollover.service.js';
import type { Request, Response, NextFunction } from 'express';

const router = Router();

router.use(authenticate);

const rolloverSchema = z.object({
  fromYear: z.number().int().min(1900).max(2998),
  employeeId: z.uuid().optional(),
}).strict();

router.post('/rollover', leaveRolloverLimiter, validateBody(rolloverSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const access = await requireModuleAccess(req, 'leave');
    if (!access.global) throw new ForbiddenError('Only a global administrator can re-run the annual leave rollover');

    const body = rolloverSchema.parse(req.body);
    const summary = await annualLeaveRolloverService.rolloverAnnualLeave(body.fromYear, {
      employeeId: body.employeeId,
      processedBy: req.user?.email ?? req.user?.employeeId ?? null,
    });
    await prisma.audit_logs.create({
      data: {
        module: 'leave',
        action: 'processed',
        entity_type: 'annual_leave_rollover',
        entity_id: body.employeeId ?? null,
        actor_name: req.user?.email || 'Unknown',
        actor_role: req.user?.role || 'Admin',
        description: `Ran annual leave rollover for ${body.fromYear}`,
        metadata: { actorId: req.user?.id ?? null, fromYear: body.fromYear, employeeId: body.employeeId ?? null },
      },
    });

    return res.json({ success: true, message: 'Annual leave rollover complete', data: summary });
  } catch (error) {
    next(error);
  }
});

router.get('/carry-forward', leaveCarryForwardController.list);

export const leaveCarryForwardRoutes = router;
