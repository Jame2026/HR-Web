import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { AttendanceService, attendanceService } from '../services/attendance.service.js';
import { BiometricService } from '../services/biometric.service.js';
import { ValidationError } from '../utils/http-error.js';
import { cacheService } from '../services/cache.service.js';
import { AppError, ConflictError, NotFoundError, UnauthorizedError } from '../utils/http-error.js';
import { prisma } from '../config/database.js';

export class AttendanceController extends BaseController {
  constructor(
    private service: AttendanceService = attendanceService,
    // Do not consume the module-level instance here.  This controller is loaded
    // while routes are being composed and can otherwise hit the biometric
    // module's ESM initialization cycle before that instance is assigned.
    private biometricService: BiometricService = new BiometricService()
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
    return value ? new Date(`1970-01-01T${value.length === 5 ? `${value}:00` : value}`) : null;
  }

  createRecord = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = req.body;
      const date = new Date(`${input.date}T00:00:00.000Z`);
      const duplicate = await prisma.attendance_records.findFirst({ where: { employee_id: input.employee_id, date, deleted_at: null } });
      if (duplicate) throw new ConflictError(`This employee already has an attendance record for ${input.date}. Edit the existing record instead.`);

      const record = await prisma.attendance_records.create({
        data: {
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
      const existing = await prisma.attendance_records.findFirst({ where: { id: req.params.id, deleted_at: null } });
      if (!existing) throw new NotFoundError('Attendance record not found');
      const input = req.body;
      const record = await prisma.attendance_records.update({
        where: { id: existing.id },
        data: {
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
      const existing = await prisma.attendance_records.findFirst({ where: { id: req.params.id, deleted_at: null } });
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

  checkIn = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = req.user?.employeeId || req.user?.id;
      if (!employeeId) throw new UnauthorizedError();

      const result = await this.service.checkIn(employeeId, req.body);
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, result, 'Checked in successfully');
    } catch (err) {
      next(err);
    }
  };

  checkOut = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = req.user?.employeeId || req.user?.id;
      if (!employeeId) throw new UnauthorizedError();

      const result = await this.service.checkOut(employeeId, req.body);
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      return this.ok(res, result, 'Checked out successfully');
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
