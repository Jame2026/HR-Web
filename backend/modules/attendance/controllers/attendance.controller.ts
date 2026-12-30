import { routeParam } from '../../../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { AttendanceService, attendanceService } from '../services/attendance.service.js';
import { BiometricService, biometricService as defaultBiometricService } from '../integrations/biometric/biometric.service.js';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { cacheService } from '../../../services/cache.service.js';
import { prisma } from '../../../config/database.js';
import { CLEARED_IN, CLEARED_OUT, stampChanges } from '../services/record-source.js';

export class AttendanceController extends BaseController {
  constructor(
    private readonly service: AttendanceService = attendanceService,
    private readonly biometricService: BiometricService = defaultBiometricService
  ) {
    super();
  }

  private async actorName(req: Request): Promise<string> {
    const employee = req.user?.employeeId
      ? await prisma.employees.findFirst({ where: { id: req.user.employeeId, deleted_at: null }, select: { first_name: true, last_name: true, display_name: true, full_name: true } })
      : null;
    return (employee && (employee.display_name || employee.full_name || `${employee.first_name || ''} ${employee.last_name || ''}`.trim())) || req.user?.email || 'Unknown';
  }

  private async recordAudit(req: Request, input: { action: 'created' | 'updated' | 'deleted'; recordId: string; description: string; branchId?: string | null }) {
    try {
      await prisma.audit_logs.create({
        data: {
          module: 'attendance',
          action: input.action,
          entity_type: 'attendance_record',
          entity_id: input.recordId,
          actor_name: await this.actorName(req),
          actor_role: req.user?.role || 'Staff',
          description: input.description,
          branch_id: input.branchId || null,
        },
      });
    } catch {
      // Audit must never fail the mutation itself.
    }
  }

  private toTime(value?: string | null): Date | null {
    if (!value) return null;
    const time = value.length === 5 ? `${value}:00` : value;
    return new Date(`1970-01-01T${time}Z`);
  }

  createRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body;
      const date = new Date(`${input.date}T00:00:00.000Z`);
      const duplicate = await prisma.attendance_records.findFirst({ where: { employee_id: input.employee_id, date, deleted_at: null } });
      if (duplicate) throw new ConflictError(`This employee already has an attendance record for ${input.date}. Edit the existing record instead.`);

      const record = await prisma.attendance_records.create({
        data: {
          ...stampChanges(null, { clock_in: this.toTime(input.clock_in), clock_out: this.toTime(input.clock_out) }, 'manual', await this.actorName(req)),
          employee_id: input.employee_id,
          date,
          clock_in: this.toTime(input.clock_in),
          clock_out: this.toTime(input.clock_out),
          break_out: this.toTime(input.break_out),
          break_in: this.toTime(input.break_in),
          status: input.status,
          late_minutes: input.status === 'late' ? input.late_minutes ?? 0 : 0,
          notes: input.notes ?? null,
          work_location_id: input.work_location_id ?? null,
        },
      });
      await this.recordAudit(req, { action: 'created', recordId: record.id, description: `Logged attendance record for employee on ${input.date} (${input.status})` });
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.created(res, record, 'Attendance record created');
    } catch (err) {
      next(err);
    }
  };

  updateRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.attendance_records.findFirst({ where: { id: routeParam(req.params.id), deleted_at: null } });
      if (!existing) throw new NotFoundError('Attendance record not found');
      const input = req.body;
      const record = await prisma.attendance_records.update({
        where: { id: existing.id },
        data: {
          ...stampChanges(existing, { clock_in: this.toTime(input.clock_in), clock_out: this.toTime(input.clock_out) }, 'manual', await this.actorName(req)),
          edited_at: new Date(),
          clock_in: this.toTime(input.clock_in),
          clock_out: this.toTime(input.clock_out),
          break_out: this.toTime(input.break_out),
          break_in: this.toTime(input.break_in),
          status: input.status,
          late_minutes: input.status === 'late' ? input.late_minutes ?? 0 : 0,
          notes: input.notes ?? null,
          work_location_id: input.work_location_id ?? null,
        },
      });
      await this.recordAudit(req, { action: 'updated', recordId: record.id, description: `Updated attendance record for employee on ${existing.date.toISOString().slice(0, 10)}` });
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, record, 'Attendance record updated');
    } catch (err) {
      next(err);
    }
  };

  deleteRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.attendance_records.findFirst({ where: { id: routeParam(req.params.id), deleted_at: null } });
      if (!existing) throw new NotFoundError('Attendance record not found');

      const recordDate = new Date(`${existing.date.toISOString().slice(0, 10)}T00:00:00`);
      const diffHours = (Date.now() - recordDate.getTime()) / (1000 * 60 * 60);
      const todayYMD = new Date().toISOString().slice(0, 10);
      if (existing.date.toISOString().slice(0, 10) < todayYMD && diffHours > 24) {
        throw new AppError('Attendance records older than 24 hours cannot be deleted or reset for re-checking in.', 400);
      }

      const record = await prisma.attendance_records.update({
        where: { id: existing.id },
        data: {
          deleted_at: new Date(),
          deleted_by: await this.actorName(req),
          clock_in: null,
          clock_out: null,
          break_in: null,
          break_out: null,
          status: 'absent',
          ...CLEARED_IN,
          ...CLEARED_OUT,
        },
      });
      await this.recordAudit(req, { action: 'deleted', recordId: record.id, description: `Deleted attendance record ${existing.id} on ${existing.date.toISOString().slice(0, 10)} to allow employee re-check in/out` });
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, record, 'Attendance record deleted');
    } catch (err) {
      next(err);
    }
  };

  rebuildFromBiometricLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { employeeId, month } = req.body as { employeeId?: string; month?: string };
      if (!employeeId || !month) throw new ValidationError('Employee and month are required');
      const result = await this.biometricService.rebuildAttendanceFromRawLogs(employeeId, month);
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, result, result.punchesReplayed
        ? `Rebuilt attendance from ${result.punchesReplayed} biometric punches.`
        : 'No stored biometric punches were found for this employee and month.');
    } catch (err) {
      next(err);
    }
  };
}

export const attendanceController = new AttendanceController();
