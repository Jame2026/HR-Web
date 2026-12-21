import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { leaveEmployeeScopeWhere, leaveScope } from '../policies/leave-scope.js';
import { prisma } from '../../../config/database.js';
import { annualLeaveRolloverService, toDays } from '../services/annual-leave-rollover.service.js';
import { currentLeaveYear } from './../services/annual-leave-carry-forward.js';

const querySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2999).optional(),
  employeeIds: z.string().trim().max(4000).optional(),
}).strict();

interface CarryForwardEntry {
  employeeId: string;
  carriedForward: number;
}

/**
 * The persisted `carried_in` for a leave year: the row whose to_year equals that year.
 * The client adds it to entitlement; it never recomputes the year-end itself.
 */
export class LeaveCarryForwardController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) throw new ValidationError('Invalid carry-forward query', z.flattenError(parsed.error));

      const access = await requireModuleAccess(req, 'leave');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Leave access is required');
      const scope = await leaveScope(req);

      const year = parsed.data.year ?? currentLeaveYear();
      const requested = (parsed.data.employeeIds ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter((id) => z.uuid().safeParse(id).success)
        .slice(0, 100);

      const scoped = await prisma.employees.findMany({
        where: {
          deleted_at: null,
          ...(requested.length ? { id: { in: requested } } : {}),
          ...leaveEmployeeScopeWhere(scope),
        },
        select: { id: true },
        take: 1000,
      });

      const carriedIn = await annualLeaveRolloverService.carriedInForYear(
        year,
        scoped.map((row) => row.id),
      );

      const entries: CarryForwardEntry[] = scoped
        .map((row) => ({ employeeId: row.id, carriedForward: toDays(carriedIn.get(row.id) ?? 0) }))
        .filter((entry) => entry.carriedForward > 0);

      res.set('Cache-Control', 'private, no-store');
      return this.ok(res, {
        year,
        entries,
        rolledOver: await annualLeaveRolloverService.isYearRolledOver(year - 1),
      });
    } catch (error) {
      next(error);
    }
  };
}

export const leaveCarryForwardController = new LeaveCarryForwardController();
