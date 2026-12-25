import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';
import { readReasonColumns } from '../services/attendance-record-reasons.js';
import { attachLeaveToRecords, attachOutsideRemarkToRecords } from '../services/attendance-leave-calendar.js';
import { employeeScopeFilter } from '../services/attendance-employee-scope.js';
import { loadMissionDays } from '../services/attendance-mission-days.js';
import { exemptStoredRow } from '../services/attendance-reason-policy.js';

const router = Router();

const HIDDEN_PAY = {
  basic_salary: null, contract_rate: null, contract_rate_currency: null, contract_rate_frequency: null, tax_method: null,
};
const EXIT_STATUSES = new Set(['inactive', 'exited', 'terminated', 'resigned', 'suspended', 'deactivate', 'deactivated']);
const EXIT_STATUS_KEYWORDS = ['exit', 'black', 'terminat', 'resign', 'suspend', 'inact'];

function exitedEmployeeIds(exitRows: Array<{ employee_id?: string | null; status?: string | null }>): Set<string> {
  const ids = exitRows
    .filter((row) => (row.status || '').toLowerCase().trim() !== 'cancelled')
    .map((row) => row.employee_id)
    .filter((id): id is string => Boolean(id));
  return new Set(ids);
}

function isActiveEmployee(employee: { status?: string | null; id: string }, exitedIds: Set<string>): boolean {
  const status = (employee.status || '').toLowerCase().trim();
  if (EXIT_STATUSES.has(status)) return false;
  if (EXIT_STATUS_KEYWORDS.some((keyword) => status.includes(keyword))) return false;
  return !exitedIds.has(employee.id);
}

function recordWhere(employeeIds: string[], startDate?: string, endDate?: string): Record<string, unknown> {
  if (!startDate && !endDate) return { deleted_at: null, employee_id: { in: employeeIds } };
  return {
    deleted_at: null,
    employee_id: { in: employeeIds },
    date: {
      ...(startDate ? { gte: new Date(`${startDate}T00:00:00.000Z`) } : {}),
      ...(endDate ? { lte: new Date(`${endDate}T23:59:59.000Z`) } : {}),
    },
  };
}

async function attachReasonColumns(records: Array<{ id: string } & Record<string, unknown>>): Promise<void> {
  if (!records.length) return;
  const reasons = await readReasonColumns(prisma, records.map((row) => row.id));
  for (const row of records) {
    const extra = reasons.get(row.id);
    if (!extra) continue;
    row.late_reason = extra.late_reason;
    row.is_late = extra.is_late;
    row.is_early_checkout = extra.is_early_checkout;
    row.early_minutes = extra.early_minutes;
  }
}

router.get('/employees-with-records', async (req, res, next) => {
  try {
    const query = z.object({
      branchId: z.uuid().optional(),
      startDate: z.iso.date().optional(),
      endDate: z.iso.date().optional(),
      teamOnly: z.enum(['true', 'false']).optional(),
      limit: z.coerce.number().int().min(1).max(10000).optional(),
    }).safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid query parameters');

    const access = await getModuleAccess(req, 'attendance');
    const scope = employeeScopeFilter(access, query.data.branchId, query.data.teamOnly === 'true');
    if (!scope) return res.json({ success: true, data: { employees: [], records: [] } });
    const empWhere: any = { deleted_at: null, ...scope };

    const empSelect = {
      id: true, first_name: true, last_name: true, display_name: true, full_name: true,
      department: true, division: true, line_manager: true, reports_to: true,
      role: true, position: true, avatar_url: true, branch_id: true, status: true,
      default_work_location_id: true, employee_code: true, biometric_user_id: true,
      attendance_late_exempt: true,
      basic_salary: true, contract_rate: true, contract_rate_currency: true,
      contract_rate_frequency: true, tax_method: true, contract_type: true,
      employment_type: true, site: true, join_date: true, bu_full_name: true,
      head_of_department: true, head_of_department_id: true,
      branches: { select: { id: true, name: true } },
      work_locations: { select: { id: true, name: true } },
    } as const;

    const [scopedEmployees, exitRows] = await Promise.all([
      attendanceOperationsService.findMany('employees', { where: empWhere, select: empSelect, orderBy: { first_name: 'asc' } }),
      attendanceOperationsService.findMany('employee_exits', { select: { employee_id: true, status: true } }),
    ]);

    const employees = access.global || !access.branchId ? scopedEmployees
      : scopedEmployees.map((e: any) => e.branch_id === access.branchId ? e : { ...e, ...HIDDEN_PAY });

    const exitedIds = exitedEmployeeIds(exitRows as any[]);
    const activeEmployees = employees.filter((e: any) => isActiveEmployee(e, exitedIds));
    const recordEmployeeIds = employees.map((e: any) => e.id);

    const recWhere = recordWhere(recordEmployeeIds, query.data.startDate, query.data.endDate);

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
    await attachReasonColumns(records as any[]);

    const fmt = (d: Date | null) => d?.toISOString() ?? null;
    const fmtDate2 = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
    const fmtTime = (d: Date | null) => d?.toISOString().slice(11, 19) ?? null;

    // Persisted per-day schedule edits are shown in the Schedules column next to
    // attendance rows, including generated rows that have no punch record yet.
    const overrideRange = query.data.startDate || query.data.endDate
      ? {
          ...(query.data.startDate ? { gte: new Date(`${query.data.startDate}T00:00:00.000Z`) } : {}),
          ...(query.data.endDate ? { lte: new Date(`${query.data.endDate}T23:59:59.999Z`) } : {}),
        }
      : null;
    const overrideRows = recordEmployeeIds.length > 0
      ? await prisma.attendance_schedule_overrides.findMany({
          where: {
            employee_id: { in: recordEmployeeIds },
            ...(overrideRange ? { date: overrideRange } : {}),
          },
          select: {
            employee_id: true, date: true, state: true, shift_id: true,
            shift: {
              select: {
                id: true, name: true, code: true, notes: true,
                start_time: true, end_time: true, color: true,
                required_hours: true, late_grace_minutes: true,
                early_leave_grace_minutes: true, time_table: true, is_overnight: true,
                deleted_at: true,
              },
            },
          },
        })
      : [];
    const scheduleOverrides = overrideRows
      .filter((row) => row.state === 'off' || (row.state === 'shift' && row.shift_id && row.shift && !row.shift.deleted_at))
      .map((row) => ({
        employee_id: row.employee_id,
        date: row.date.toISOString().slice(0, 10),
        state: row.state,
        shift_id: row.shift_id,
        shift: row.state === 'shift' && row.shift ? {
          id: row.shift.id,
          name: row.shift.name,
          code: row.shift.code,
          notes: row.shift.notes,
          start_time: fmtTime(row.shift.start_time),
          end_time: fmtTime(row.shift.end_time),
          color: row.shift.color,
          required_hours: row.shift.required_hours == null ? null : Number(row.shift.required_hours),
          late_grace_minutes: row.shift.late_grace_minutes,
          early_leave_grace_minutes: row.shift.early_leave_grace_minutes,
          time_table: row.shift.time_table,
          is_overnight: row.shift.is_overnight,
        } : null,
      }));

    // Leave is attached per employee and date in a fixed number of range queries:
    // an employee on leave has no punch, so without this the row reads as absent.
    const { rows: withLeave, index: leaveIndex } = await attachLeaveToRecords(records as any[], {
      employeeIds: recordEmployeeIds,
      from: query.data.startDate,
      to: query.data.endDate,
      branchId: query.data.branchId ?? null,
    });

    // The Working Outside reason lives on the outside session, not in the attendance
    // notes, so stamp it onto each row for the Time Log detail Remark.
    const withOutsideRemark = await attachOutsideRemarkToRecords(withLeave as any[], {
      employeeIds: recordEmployeeIds,
      from: query.data.startDate,
      to: query.data.endDate,
    });

    // Missions are shown in the Status column like leave; a day on mission often has no punch, so they come
    // back as a flat list the client matches to each employee and day.
    const missionDays = await loadMissionDays({ employeeIds: recordEmployeeIds, from: query.data.startDate, to: query.data.endDate });

    // An exempt employee is never reported late: the stored verdict is cleared here too,
    // so a row written before the exemption (or by a path that bypasses it) still reads
    // on time. clock_in is never altered — it keeps the real check-in time.
    const exemptIds = new Set(employees.filter((e: any) => e.attendance_late_exempt).map((e: any) => e.id));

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
        missionDays,
        scheduleOverrides,
        records: withOutsideRemark.map((raw: any) => {
          // One rule for the exemption, shared with the self-service read path.
          const r: any = exemptStoredRow(raw, exemptIds.has(raw.employee_id));
          return {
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
            is_late: r.late_exempt ? false : (r.is_late ?? (r.status === 'late' || (r.late_minutes ?? 0) > 0)),
            is_early_checkout: r.is_early_checkout ?? ((r.early_leave_minutes ?? 0) > 0 || r.early_checkout_reason != null),
            early_minutes: r.early_minutes ?? r.early_leave_minutes ?? 0,
            late_reason: r.late_reason ?? null,
            workingOutsideReason: r.workingOutsideReason ?? null,
            leave: r.leave ?? null,
          };
        }),
      },
    });
  } catch (error) { next(error); }
});

export const employeeRecordsRoutes = router;
