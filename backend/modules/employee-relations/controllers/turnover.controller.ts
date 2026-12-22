import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../../../config/database.js';
import { getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { calculateTurnover, reportPeriod } from '../services/turnover.js';

// Read both histories together. The service needs chronological events, including
// later exits and transfers, to recover an employee's status and branch at month start.
function loadTurnoverHistory(start: Date, end: Date, includePay: boolean) {
    return prisma.$transaction([
        prisma.branches.findMany({
            where: { deleted_at: null },
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        }),
        prisma.employees.findMany({
            where: { deleted_at: null, join_date: { lte: end } },
            select: {
                first_name: true,
                last_name: true,
                branch_id: true,
                join_date: true,
                status: true,
                position: true,
                role: true,
                department: true,
                division: true,
                site: true,
                work_locations: { select: { name: true } },
                contract_rate: includePay,
                contract_rate_currency: includePay,
                basic_salary: includePay,
                allowance: includePay,
                employee_exits: {
                    where: { status: 'active' },
                    orderBy: { last_working_day: 'asc' },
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
}

/** Exit access controls the report. Employee access also gates personal details. */
export async function turnoverReport(req: Request, res: Response, next: NextFunction) {
    try {
        const access = await requireModuleAccess(req, 'exit');
        const [people, payroll] = await Promise.all([
            getModuleAccess(req, 'employees'),
            getModuleAccess(req, 'payroll'),
        ]);
        const { month, start, end } = reportPeriod(req.query.month, getCambodiaDateStr());
        const [branches, employees] = await loadTurnoverHistory(start, end, payroll.hasModule);

        // Filtering by current branch in SQL would drop staff who transferred out.
        const columns = calculateTurnover(
            employees,
            branches,
            start,
            end,
            access.branchId,
            (employee) => [access, people].every((permission) =>
                canAccessRecord(permission, { branchId: employee.branch_id }, { allowOwn: false }),
            ),
            (employee) => canAccessRecord(payroll, { branchId: employee.branch_id }, { allowOwn: false }),
        );
        res.json({ success: true, data: { month, through: end.toISOString().slice(0, 10), columns } });
    } catch (error) {
        next(error);
    }
}
