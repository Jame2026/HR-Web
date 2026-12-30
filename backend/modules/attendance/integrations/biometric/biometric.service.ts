import { BiometricDirectory } from './biometric-directory.js';
import { BiometricRepository, biometricRepository } from '../../repositories/biometric.repository.js';
import { AttendanceRepository, attendanceRepository } from '../../repositories/attendance.repository.js';
import { AttendanceService, attendanceService } from '../../services/attendance.service.js';
import { UnitOfWork, unitOfWork } from '../../../../models/unit-of-work.js';
import { RawPunchRecord } from '../../types/biometric.types.js';
import { logger } from '../../../../config/logger.js';
import { CLEARED_IN, CLEARED_OUT, stampIn, stampOut } from '../../services/record-source.js';
import { prisma } from '../../../../config/database.js';
import { ValidationError } from '../../../../utils/http-error.js';

function punchLocalTime(timestamp: RawPunchRecord['timestamp']): { dateStr: string; timeStr: string; punchDate: Date } | null {
  let dateStr: string;
  let timeStr: string;
  if (typeof timestamp === 'string' && timestamp.includes(' ') && !timestamp.includes('T') && !timestamp.includes('+') && !timestamp.endsWith('Z')) {
    const [date, time] = timestamp.trim().split(/\s+/);
    dateStr = date;
    timeStr = time ? time.slice(0, 8) : '00:00:00';
  } else {
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) return null;
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });
    const parts: Record<string, string> = {};
    formatter.formatToParts(parsed).forEach((part) => { parts[part.type] = part.value; });
    dateStr = `${parts.year}-${parts.month}-${parts.day}`;
    timeStr = `${parts.hour}:${parts.minute}:${parts.second}`;
  }
  if (!dateStr || !timeStr) return null;
  return { dateStr, timeStr, punchDate: new Date(`${dateStr}T${timeStr}+07:00`) };
}

export class BiometricService extends BiometricDirectory {

  constructor(
    biometricRepo: BiometricRepository = biometricRepository,
    attendanceRepo: AttendanceRepository = attendanceRepository,
    private readonly attendService: AttendanceService = attendanceService,
    private readonly _uow: UnitOfWork = unitOfWork
  ) { super(biometricRepo, attendanceRepo); }

  /**
   * Handles GET /iclock/getrequest for device heartbeat and pending command dispatch
   */
  async handleHeartbeatAndCommands(deviceSerial: string): Promise<string> {
    if (deviceSerial) {
      await this.recordDeviceActivity(deviceSerial);
    }

    const pendingCmds = await this.biometricRepo.findPendingCommands(deviceSerial);
    if (pendingCmds && pendingCmds.length > 0) {
      logger.info(`[ZKTeco ADMS] Dispatching ${pendingCmds.length} commands to SN: ${deviceSerial}`);
      const commandLines = pendingCmds.map((c) => `C:${c.id}:${c.command}`).join('\r\n') + '\r\n';
      const cmdIds = pendingCmds.map((c) => c.id);
      await this.biometricRepo.markCommandsSent(cmdIds);
      return commandLines;
    }

    return 'OK\r\n';
  }

  /**
   * Handles POST /iclock/devicecmd for command acknowledgment
   */
  async handleCommandAck(_deviceSerial: string, rawBody: string): Promise<void> {
    const lines = rawBody.split('\n');
    for (const line of lines) {
      const match = /ID=(\d+)&Return=(-?\d+)/.exec(line);
      if (match) {
        const cmdId = Number.parseInt(match[1], 10);
        const returnCode = Number.parseInt(match[2], 10);
        const status = returnCode === 0 ? 'success' : 'failed';
        await this.biometricRepo.updateCommandStatus(cmdId, status);
      }
    }
  }

  /**
   * Processes a single raw punch record into Prisma attendance and raw logs
   */
  async processPunchRecord(
    punch: RawPunchRecord,
    options: { saveRawLog?: boolean; recordDeviceActivity?: boolean } = {}
  ): Promise<void> {
    const saveRawLog = options.saveRawLog ?? true;
    const recordDeviceActivity = options.recordDeviceActivity ?? true;
    const { userId, timestamp, punchType, verifyType, deviceSerial } = punch;
    if (!userId || !timestamp) return;
    const localTime = punchLocalTime(timestamp);
    if (!localTime) return;
    const { dateStr, timeStr, punchDate } = localTime;

    // 1. Look up device and employee
    const device = await this.getOrFetchDevice(deviceSerial || '');
    const allEmployees = await this.getOrFetchEmployees();
    const employee = this.findEmployeeInMemory(userId, device?.branch_id, device?.work_location_id, allEmployees);

    if (!employee) {
      logger.warn(`[ZKTeco ADMS] User ID [${userId}] is not mapped to any employee in the directory.`);
      if (saveRawLog) await this.biometricRepo.createRawLog({
        device_serial: deviceSerial || 'ZK-ADMS',
        biometric_user_id: String(userId),
        punch_time: punchDate,
        punch_state: punchType ?? 0,
        verify_type: verifyType ?? 1,
        processed: false,
      });
      return;
    }

    // A turned-off clock location keeps the raw punch but records no attendance.
    const turnedOff = device?.work_location_id && await prisma.work_locations.findFirst({
      where: { id: device.work_location_id, status: 'disabled' }, select: { id: true },
    });
    if (turnedOff) {
      logger.warn(`[ZKTeco ADMS] Ignored a punch from a turned-off location (device ${deviceSerial}).`);
      if (saveRawLog) await this.biometricRepo.createRawLog({
        device_serial: deviceSerial || 'ZK-ADMS',
        biometric_user_id: String(userId),
        punch_time: punchDate,
        punch_state: punchType ?? 0,
        verify_type: verifyType ?? 1,
        processed: false,
      });
      return;
    }

    // 2. Fetch existing attendance record for today
    const existingRecord = await this.attendanceRepo.findTodayRecord(employee.id, dateStr);

    // 3. Evaluate punch against shift calculation engine
    const { updatePayload, ignored, description } = this.attendService.calculatePunch(existingRecord, {
      employee,
      dateStr,
      timeStr,
      deviceSerial,
      deviceBranchId: device?.branch_id,
      deviceWorkLocationId: device?.work_location_id,
    });

    logger.info(`[ZKTeco ADMS] ${description}`);

    if (ignored || Object.keys(updatePayload).length === 0) {
      if (saveRawLog) await this.biometricRepo.createRawLog({
        device_serial: deviceSerial || 'ZK-ADMS',
        biometric_user_id: String(userId),
        punch_time: punchDate,
        punch_state: punchType ?? 0,
        verify_type: verifyType ?? 1,
        processed: false,
      });
      return;
    }

    // 4. Upsert attendance record via Repository
    const dateObj = new Date(`${dateStr}T00:00:00.000Z`);
    const savedRecord = await this.attendanceRepo.upsertAttendance(employee.id, dateObj, {
      ...updatePayload,
      ...('clock_in' in updatePayload ? stampIn('device') : {}),
      ...('clock_out' in updatePayload ? stampOut('device') : {}),
      work_location_id: employee.default_work_location_id || device?.work_location_id || null,
      clock_in_branch_id: employee.branch_id || device?.branch_id || null,
    } as any);

    // 5. Insert raw audit log linked to attendance record
    if (saveRawLog) await this.biometricRepo.createRawLog({
      device_serial: deviceSerial || 'ZK-ADMS',
      biometric_user_id: String(userId),
      punch_time: punchDate,
      punch_state: punchType ?? 0,
      verify_type: verifyType ?? 1,
      processed: true,
      attendance_record_id: savedRecord.id,
    });

    // 6. Update device activity
    if (deviceSerial && recordDeviceActivity) {
      await this.recordDeviceActivity(deviceSerial);
    }
  }

  /**
   * Rebuild a single employee's monthly attendance from punches already received
   * by ADMS. This intentionally does not contact or erase data on the terminal.
   */
  async rebuildAttendanceFromRawLogs(employeeId: string, month: string): Promise<{ daysRebuilt: number; punchesReplayed: number }> {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new ValidationError('Month must use YYYY-MM format');
    }

    const monthStart = new Date(`${month}-01T00:00:00.000Z`);
    const monthEnd = new Date(monthStart);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);

    // The employee/site may just have been corrected, so never use a stale
    // directory when matching historical raw punches.
    this.employeeDirectoryCache = null;
    const employees = await this.getOrFetchEmployees();
    const target = employees.find((employee) => employee.id === employeeId);
    if (!target) throw new ValidationError('Active employee was not found');

    const rawLogs = await prisma.biometric_raw_logs.findMany({
      where: { punch_time: { gte: monthStart, lt: monthEnd } },
      orderBy: [{ punch_time: 'asc' }, { created_at: 'asc' }],
    });

    // Re-evaluate matches using today's employee/site assignment. This lets
    // previously unprocessed Kampong Thom scans become valid attendance.
    const targetLogs = [] as typeof rawLogs;
    for (const log of rawLogs) {
      const device = await this.getOrFetchDevice(log.device_serial);
      const employee = this.findEmployeeInMemory(
        log.biometric_user_id,
        device?.branch_id,
        device?.work_location_id,
        employees
      );
      if (employee?.id === target.id) targetLogs.push(log);
    }

    if (targetLogs.length === 0) {
      return { daysRebuilt: 0, punchesReplayed: 0 };
    }

    const cambodiaDate = (value: Date) => {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts(value).reduce<Record<string, string>>((result, part) => {
        result[part.type] = part.value;
        return result;
      }, {});
      return `${parts.year}-${parts.month}-${parts.day}`;
    };
    const affectedDates = [...new Set(targetLogs.map((log) => cambodiaDate(log.punch_time)))];

    // Clear only machine-derived punch fields for dates that will be replayed.
    // No other employees or months are modified.
    await prisma.attendance_records.updateMany({
      where: { employee_id: employeeId, date: { in: affectedDates.map((date) => new Date(`${date}T00:00:00.000Z`)) } },
      data: {
        clock_in: null,
        break_out: null,
        break_in: null,
        clock_out: null,
        late_minutes: 0,
        early_leave_minutes: 0,
        hours_worked: null,
        status: 'ontime',
        notes: 'Rebuilding from biometric raw logs',
        ...CLEARED_IN,
        ...CLEARED_OUT,
        deleted_at: null,
        deleted_by: null,
      },
    });

    for (const log of targetLogs) {
      // Use the Cambodia-local timestamp format expected by the punch engine.
      const dateTime = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
      }).formatToParts(log.punch_time).reduce<Record<string, string>>((parts, part) => {
        parts[part.type] = part.value;
        return parts;
      }, {});
      await this.processPunchRecord({
        userId: log.biometric_user_id,
        timestamp: `${dateTime.year}-${dateTime.month}-${dateTime.day} ${dateTime.hour}:${dateTime.minute}:${dateTime.second}`,
        punchType: log.punch_state ?? 0,
        verifyType: log.verify_type ?? 1,
        deviceSerial: log.device_serial,
      }, { saveRawLog: false, recordDeviceActivity: false });
    }

    return { daysRebuilt: affectedDates.length, punchesReplayed: targetLogs.length };
  }
}

export const biometricService = new BiometricService();
