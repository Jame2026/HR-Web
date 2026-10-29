import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { AttendanceService, attendanceService } from '../services/attendance.service.js';
import { BiometricService, biometricService } from '../services/biometric.service.js';
import { ValidationError } from '../utils/http-error.js';
import { cacheService } from '../services/cache.service.js';
import { UnauthorizedError } from '../utils/http-error.js';

export class AttendanceController extends BaseController {
  constructor(
    private service: AttendanceService = attendanceService,
    private biometricService: BiometricService = biometricService
  ) {
    super();
  }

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
