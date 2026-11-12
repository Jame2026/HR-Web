import type { RawPunchRecord } from '../../types/biometric.types.js';
import type { EmployeeWithRelations } from '../../types/attendance.types.js';

export class BiometricProtocol {
  /**
   * Fuzzy matches biometric user ID against employee directory
   */
  findEmployeeInMemory(
    userId: string,
    deviceBranchId: string | null | undefined,
    deviceWorkLocationId: string | null | undefined,
    allEmployees: EmployeeWithRelations[]
  ): EmployeeWithRelations | null {
    if (!userId || !allEmployees || allEmployees.length === 0) return null;
    const cleanId = String(userId).trim();
    const numMatch = cleanId.match(/\d+/);
    const numVal = numMatch ? parseInt(numMatch[0], 10) : NaN;
    const rawNumStr = !isNaN(numVal) ? String(numVal) : cleanId;
    const padded3Str = !isNaN(numVal) ? String(numVal).padStart(3, '0') : cleanId;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);

    const biometricMatch = (emp: EmployeeWithRelations) => {
      if (isUuid) {
        return emp.id === cleanId || emp.biometric_user_id === cleanId;
      }
      const bio = String(emp.biometric_user_id || '').trim();
      return (
        bio === rawNumStr ||
        bio === padded3Str ||
        bio.endsWith(padded3Str) ||
        bio.endsWith(` ${rawNumStr}`)
      );
    };
    const employeeCodeMatch = (emp: EmployeeWithRelations) => {
      if (isUuid) return emp.id === cleanId;
      const code = String(emp.employee_code || '').trim();
      return code === rawNumStr || code === padded3Str;
    };

    // A terminal PIN must always prefer an explicit biometric ID over an
    // employee-code fallback. Otherwise employee code "09" can steal scans
    // from the employee whose terminal PIN is "9".
    const matchFn = (emp: EmployeeWithRelations) => biometricMatch(emp) || employeeCodeMatch(emp);

    // 1. Strict branch / work-location match if device belongs to a branch or site
    if (deviceBranchId || deviceWorkLocationId) {
      const locationMatches = allEmployees.filter((e) => {
        const matchesBranch = deviceBranchId && e.branch_id === deviceBranchId;
        const matchesLocation = deviceWorkLocationId && e.default_work_location_id === deviceWorkLocationId;
        return (matchesBranch || matchesLocation) && matchFn(e);
      });
      // When a biometric terminal is installed at a specific branch/site,
      // NEVER cross-match employees from other companies/branches to prevent ID collisions.
      return locationMatches.find(biometricMatch) || locationMatches.find(employeeCodeMatch) || null;
    }

    // 2. Global directory match only for unassigned / floating devices
    return allEmployees.find(biometricMatch) || allEmployees.find(employeeCodeMatch) || null;
  }

  /**
   * Parses raw lines posted by ZKTeco ADMS
   */
  parseAttLogLines(rawBody: string, deviceSerial: string): RawPunchRecord[] {
    const lines = rawBody.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
    const punches: RawPunchRecord[] = [];

    for (const line of lines) {
      // Format A: Key-Value pairs (PIN=1\tCHECKTIME=2026-09-03 09:30:00\tCHECKTYPE=0\tVERIFYTYPE=1)
      if (line.includes('=')) {
        const parts = line.split(/[\t,]+/);
        const data: Record<string, string> = {};
        for (const p of parts) {
          const [k, v] = p.split('=');
          if (k && v !== undefined) data[k.trim().toUpperCase()] = v.trim();
        }
        const userId = data.PIN || data.USERID || data.ID;
        const timestamp = data.CHECKTIME || data.TIME;
        const punchType = data.CHECKTYPE !== undefined ? parseInt(data.CHECKTYPE, 10) : 0;
        const verifyType = data.VERIFYTYPE !== undefined ? parseInt(data.VERIFYTYPE, 10) : 1;
        if (userId && timestamp) {
          punches.push({ userId, timestamp, punchType, verifyType, deviceSerial });
        }
        continue;
      }

      // Format B: Tab or Space separated (1\t2026-09-03 09:30:00\t0\t1...)
      const cols = line.split('\t');
      if (cols.length >= 2) {
        const userId = cols[0].trim();
        const timestamp = cols[1].trim();
        const punchType = cols[2] ? parseInt(cols[2].trim(), 10) : 0;
        const verifyType = cols[3] ? parseInt(cols[3].trim(), 10) : 1;
        if (userId && timestamp) {
          punches.push({ userId, timestamp, punchType, verifyType, deviceSerial });
        }
      }
    }

    return punches;
  }

  /**
   * Generates standard ADMS Handshake Config Response
   */
  getConfigResponse(deviceSerial: string): string {
    return [
      `GET OPTION FROM: ${deviceSerial || 'ZKTeco'}`,
      'Stamp=0',
      'OpStamp=0',
      'PhotoStamp=0',
      'ATTLOGStamp=0',
      'OPERLOGStamp=0',
      'ATTPHOTOStamp=0',
      'ErrorDelay=30',
      'Delay=5',
      'TransTimes=00:00;14:00',
      'TransInterval=1',
      'TransFlag=1111000000',
      'TimeZone=7',
      'Realtime=1',
      'Encrypt=0',
      'ServerVer=3.4.1',
      'PushProtVer=3.2.0',
    ].join('\r\n') + '\r\n';
  }

}
