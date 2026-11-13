import type { BiometricRepository } from '../../repositories/biometric.repository.js';
import type { AttendanceRepository } from '../../repositories/attendance.repository.js';
import type { DeviceMetadata } from '../../types/biometric.types.js';
import type { EmployeeWithRelations } from '../../types/attendance.types.js';
import { BiometricMonitor } from './biometric-monitor.js';

export class BiometricDirectory extends BiometricMonitor {
  private readonly deviceCache = new Map<string, { data: DeviceMetadata; time: number }>();
  protected employeeDirectoryCache: EmployeeWithRelations[] | null = null;
  private employeeDirectoryTime = 0;

  constructor(biometricRepo: BiometricRepository, protected readonly attendanceRepo: AttendanceRepository) { super(biometricRepo); }

  /**
   * Cached device lookup (5 min TTL)
   */
  async getOrFetchDevice(deviceSerial: string): Promise<DeviceMetadata | null> {
    if (!deviceSerial) return null;
    const cached = this.deviceCache.get(deviceSerial);
    if (cached && Date.now() - cached.time < 300000) {
      return cached.data;
    }

    const data = await this.biometricRepo.findDeviceBySerial(deviceSerial);
    if (data) {
      this.deviceCache.set(deviceSerial, { data, time: Date.now() });
    }
    return data;
  }

  /**
   * Cached employee directory lookup (2 min TTL)
   */
  async getOrFetchEmployees(): Promise<EmployeeWithRelations[]> {
    if (this.employeeDirectoryCache && Date.now() - this.employeeDirectoryTime < 120000) {
      return this.employeeDirectoryCache;
    }

    const data = await this.attendanceRepo.findEmployeeDirectory();
    this.employeeDirectoryCache = data || [];
    this.employeeDirectoryTime = Date.now();
    return this.employeeDirectoryCache;
  }

}
