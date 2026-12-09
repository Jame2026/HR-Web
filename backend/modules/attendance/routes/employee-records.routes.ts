import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { readReasonColumns } from '../services/attendance-record-reasons.js';
import { attachLeaveToRecords } from '../services/attendance-leave-calendar.js';

const router = Router();

router.get('/employees-with-records', async (req, res, next) => {
  try {
    const query = z.object({
      branchId: z.uuid().optional(),
      startDate: z.iso.date().optional(),
      endDate: z.iso.date().optional(),
      limit: z.coerce.number().int().min(1).max(10000).optional(),
    }).safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid query parameters');

    const access = await getModuleAccess(req, 'attendance');

    // Build employee filter
    const empWhere: any = { deleted_at: null };
    if (access.global) {
      if (query.data.branchId) empWhere.branch_id = query.data.branchId;
    } else if (access.branchId) {
      empWhere.branch_id = access.branchId;
    } else if (access.employeeId) {
      empWhere.id = access.employeeId;
    } else {
      return res.json({ success: true, data: { employees: [], records: [] } });
    }

    const empSelect = {
      id: true, first_name: true, last_name: true, display_name: true, full_name: true,
      department: true, division: true, line_manager: true, reports_to: true,
      role: true, position: true, avatar_url: true, branch_id: true, status: true,
      default_work_location_id: true, employee_code: true, biometric_user_id: true,
      basic_salary: true, contract_rate: true, contract_rate_currency: true,
      contract_rate_frequency: true, tax_method: true, contract_type: true,
      employment_type: true, site: true, join_date: true, bu_full_name: true,
      head_of_department: true,
      branches: { select: { id: true, name: true } },
      work_locations: { select: { id: true, name: true } },
    } as const;

    // Fetch employees and exited employee IDs in parallel
    const [employees, exitRows] = await Promise.all([
      attendanceOperationsService.findMany('employees', { where: empWhere, select: empSelect, orderBy: { first_name: 'asc' } }),
      attendanceOperationsService.findMany('employee_exits', { select: { employee_id: true, status: true } }),
    ]);

    const exitedIds = new Set(
      exitRows.filter((e: any) => (e.status || '').toLowerCase().trim() !== 'cancelled').map((e: any) => e.employee_id).filter(Boolean)
    );

    const EXIT_STATUSES = new Set(['inactive', 'exited', 'terminated', 'resigned', 'suspended', 'deactivate', 'deactivated']);
    const activeEmployees = employees.filter((e: any) => {
      const st = (e.status || '').toLowerCase().trim();
      if (EXIT_STATUSES.has(st) || ['exit', 'black', 'terminat', 'resign', 'suspend', 'inact'].some((k) => st.includes(k))) return false;
      return !exitedIds.has(e.id);
    });
    const recordEmployeeIds = employees.map((e: any) => e.id);

    // Build record date filter
    const recWhere: any = { deleted_at: null, employee_id: { in: recordEmployeeIds } };
    if (query.data.startDate || query.data.endDate) {
      recWhere.date = {
        ...(query.data.startDate ? { gte: new Date(`${query.data.startDate}T00:00:00.000Z`) } : {}),
        ...(query.data.endDate ? { lte: new Date(`${query.data.endDate}T23:59:59.000Z`) } : {}),
      };
    }

    const records = recordEmployeeIds.length > 0 ? await attendanceOperationsService.findMany('attendance_records', {
      where: recWhere,
      select: {
        id: true, employee_id: true, date: true, clock_in: true, clock_out: true,
        break_out: true, break_in: true, early_leave_minutes: true,
        clock_in_latitude: true, clock_in_longitude: true,
        clock_out_latitude: true, clock_out_longitude: true,
        clock_in_branch_id: true, clock_out_branch_id: true, work_location_id: true,
        status: true, late_minutes: true, hours_worked: true, notes: true,

        early_checkout_reason: true,
        deleted_at: true,
        work_locations: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      take: query.data.limit ?? 5000,
    }) : [];
    if (records.length > 0) {
      const reasons = await readReasonColumns(prisma, records.map((row: any) => row.id));
      for (const row of records as any[]) {
        const extra = reasons.get(row.id);
        if (!extra) continue;
        row.late_reason = extra.late_reason;
        row.is_late = extra.is_late;
        row.is_early_checkout = extra.is_early_checkout;
        row.early_minutes = extra.early_minutes;
      }
    }

    const fmt = (d: Date | null) => d?.toISOString() ?? null;
    const fmtDate2 = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
    const fmtTime = (d: Date | null) => d?.toISOString().slice(11, 19) ?? null;

    // Leave is attached per employee and date in a fixed number of range queries:
    // an employee on leave has no punch, so without this the row reads as absent.
    const { rows: withLeave, index: leaveIndex } = await attachLeaveToRecords(records as any[], {
      employeeIds: recordEmployeeIds,
      from: query.data.startDate,
      to: query.data.endDate,
      branchId: query.data.branchId ?? null,
    });

    return res.json({
      success: true,
      data: {
        employees: activeEmployees.map((e: any) => ({
          ...e,
          join_date: fmtDate2((e as any).join_date),
        })),
        recordEmployees: employees.map((e: any) => ({
          ...e,
          join_date: fmtDate2((e as any).join_date),
        })),
        // Days the employee did not punch at all have no row to attach to; the client
        // generates those rows, so the leave days come back as a flat list too.
        leaveDays: leaveIndex.entries(),
        records: withLeave.map((r: any) => ({
          ...r,
          date: fmtDate2(r.date),
          clock_in: fmtTime(r.clock_in),
          clock_out: fmtTime(r.clock_out),
          break_out: fmtTime(r.break_out),
          break_in: fmtTime(r.break_in),
          early_leave_minutes: r.early_leave_minutes != null ? Number(r.early_leave_minutes) : 0,
          hours_worked: r.hours_worked != null ? Number(r.hours_worked) : null,
          deleted_at: fmt(r.deleted_at),
          work_location: r.work_locations ?? null,
          is_late: r.is_late ?? (r.status === 'late' || (r.late_minutes ?? 0) > 0),
          is_early_checkout: r.is_early_checkout ?? ((r.early_leave_minutes ?? 0) > 0 || r.early_checkout_reason != null),
          early_minutes: r.early_minutes ?? r.early_leave_minutes ?? 0,
          late_reason: r.late_reason ?? null,
          leave: r.leave ?? null,
        })),
      },
    });
  } catch (error) { next(error); }
});

export const employeeRecordsRoutes = router;
