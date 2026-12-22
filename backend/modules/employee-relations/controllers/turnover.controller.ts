import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../../../config/database.js';
import { getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { ValidationError } from '../../../utils/http-error.js';
import { calculateTurnover } from '../services/turnover.js';

export async function turnoverReport(req: Request, res: Response, next: NextFunction) {
  try {
    const access = await requireModuleAccess(req, 'exit');
    const people = await getModuleAccess(req, 'employees');
    const today = getCambodiaDateStr();
    const month = req.query.month ?? today.slice(0, 7);
    if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7)) {
      throw new ValidationError('Select a current or past month');
    }
    const start = new Date(month + '-01');
    const end = new Date(Math.min(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0), Date.parse(today)));
    // Scope the historical columns after reconstructing moves. Current branch alone loses outgoing staff.
    const [branches, employees] = await prisma.$transaction([
      prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      prisma.employees.findMany({
        where: { deleted_at: null, join_date: { lte: end } },
        select: {
          first_name: true, last_name: true, branch_id: true, join_date: true, status: true,
          employee_exits: {
            where: { status: 'active' }, orderBy: { last_working_day: 'asc' },
            select: { last_working_day: true, exit_type: true },
          },
          employee_movements: {
            where: { deleted_at: null, application_status: 'applied', effective_date: { gte: start } },
            orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
            select: { effective_date: true, previous_values: true, new_values: true },
          },
        },
      }),
    ]);
    const columns = calculateTurnover(employees, branches, start, end, access.branchId, employee =>
      [access, people].every(permission => canAccessRecord(permission, { branchId: employee.branch_id }, { allowOwn: false })));
    res.json({ success: true, data: { month, through: end.toISOString().slice(0, 10), columns } });
  } catch (error) { next(error); }
}
