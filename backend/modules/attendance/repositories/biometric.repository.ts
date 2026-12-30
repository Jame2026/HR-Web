import { biometric_raw_logs, biometric_devices, biometric_device_commands, system_settings, Prisma } from '@prisma/client';
import { BaseRepository, TransactionClient } from '../../../models/base.repository.js';
import { prisma } from '../../../config/database.js';

export class BiometricRepository extends BaseRepository<
  biometric_raw_logs,
  Prisma.biometric_raw_logsCreateInput,
  Prisma.biometric_raw_logsUpdateInput,
  Prisma.biometric_raw_logsWhereInput,
  Prisma.biometric_raw_logsOrderByWithRelationInput,
  Prisma.biometric_raw_logsDelegate<any>
> {
  constructor() {
    super('biometric_raw_logs');
  }

  /**
   * Fetch device by its serial number including branch info
   */
  async findDeviceBySerial(deviceSerial: string, tx?: TransactionClient) {
    const client = tx || prisma;
    return client.biometric_devices.findUnique({
      where: { device_serial: deviceSerial },
      include: {
        branches: {
          select: { name: true },
        },
      },
    });
  }

  /**
   * Update device status, sync time, or offline flags
   */
  async updateDevice(
    deviceId: string,
    data: Prisma.biometric_devicesUpdateInput,
    tx?: TransactionClient
  ): Promise<biometric_devices> {
    const client = tx || prisma;
    return client.biometric_devices.update({
      where: { id: deviceId },
      data,
    });
  }

  /**
   * Fetch all active devices for health check watchdog
   */
  async findDevicesForWatchdog(tx?: TransactionClient): Promise<any[]> {
    const client = tx || prisma;
    return client.biometric_devices.findMany({
      // A device turned off on purpose must not raise offline alerts.
      where: { disabled_at: null },
      select: {
        id: true,
        device_name: true,
        device_serial: true,
        status: true,
        last_sync_at: true,
        alerted_offline: true,
        branches: {
          select: { name: true },
        },
      },
    });
  }

  /**
   * Get pending commands for a device
   */
  async findPendingCommands(deviceSerial: string, limit = 10, tx?: TransactionClient): Promise<biometric_device_commands[]> {
    const client = tx || prisma;
    return client.biometric_device_commands.findMany({
      where: {
        device_serial: deviceSerial,
        status: 'pending',
      },
      orderBy: { id: 'asc' },
      take: limit,
    });
  }

  /**
   * Mark commands as sent
   */
  async markCommandsSent(commandIds: bigint[], tx?: TransactionClient): Promise<void> {
    const client = tx || prisma;
    await client.biometric_device_commands.updateMany({
      where: { id: { in: commandIds } },
      data: {
        status: 'sent',
        sent_at: new Date(),
      },
    });
  }

  /**
   * Fetch system setting by key
   */
  async getSystemSetting(key: string, tx?: TransactionClient): Promise<system_settings | null> {
    const client = tx || prisma;
    return client.system_settings.findUnique({
      where: { key },
    });
  }
}

export const biometricRepository = new BiometricRepository();
