import type { BiometricRepository } from '../../repositories/biometric.repository.js';
import { sendTelegramNotification } from '../../../notifications/index.js';
import { logger } from '../../../../config/logger.js';
import { BiometricProtocol } from './biometric-protocol.js';

export class BiometricMonitor extends BiometricProtocol {
  private readonly deviceHeartbeatThrottle = new Map<string, number>();
  constructor(protected readonly biometricRepo: BiometricRepository) { super(); }

  /**
   * Sends device alert via Telegram if enabled in system settings
   */
  async sendDeviceTelegramNotification(message: string): Promise<void> {
    try {
      const notifSetting = await this.biometricRepo.getSystemSetting('biometric_offline_alert_enabled');
      if (notifSetting?.value === 'false') return;

      await sendTelegramNotification(message);
    } catch (err: any) {
      logger.warn('[ZKTeco ADMS] Telegram notification exception:', err?.message || err);
    }
  }

  /**
   * Updates device heartbeat and recovers offline status if reconnected
   */
  async recordDeviceActivity(deviceSerial: string): Promise<void> {
    if (!deviceSerial) return;
    const now = Date.now();
    const lastRecorded = this.deviceHeartbeatThrottle.get(deviceSerial) || 0;
    const shouldUpdateDb = now - lastRecorded > 60000;

    try {
      const dev = await this.biometricRepo.findDeviceBySerial(deviceSerial);
      if (!dev) {
        logger.warn(`[ZKTeco ADMS] Device ${deviceSerial} not registered in biometric_devices.`);
        return;
      }

      if (dev.alerted_offline) {
        logger.info(`[ZKTeco ADMS] Device ${dev.device_name} (${deviceSerial}) RECOVERED! Sending recovery alert...`);
        await this.biometricRepo.updateDevice(dev.id, {
          status: 'online',
          last_sync_at: new Date(),
          alerted_offline: false,
        });

        this.deviceHeartbeatThrottle.set(deviceSerial, now);

        const branchName = dev.branches?.name || 'Branch Office';
        const recoveryTime = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Phnom_Penh',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }).format(new Date());

        const recoveryMsg = [
          '✅ <b>Biometric Device Back Online</b>',
          '',
          `📍 <b>Location / Branch:</b> ${branchName}`,
          `📟 <b>Device:</b> ${dev.device_name} (<code>${deviceSerial}</code>)`,
          `🕒 <b>Reconnected At:</b> ${recoveryTime}`,
          '📶 <b>Status:</b> Communication restored. Online and actively syncing.',
        ].join('\n');

        await this.sendDeviceTelegramNotification(recoveryMsg);
      } else if (shouldUpdateDb) {
        await this.biometricRepo.updateDevice(dev.id, {
          status: 'online',
          last_sync_at: new Date(),
        });
        this.deviceHeartbeatThrottle.set(deviceSerial, now);
      }
    } catch (err: any) {
      logger.error('[ZKTeco ADMS] Error updating device activity:', err?.message || err);
    }
  }

  /**
  * Offline Watchdog: Checks communication health of all active biometric terminals
  */
  async checkBiometricDeviceHealth(): Promise<void> {
    try {
      const enabledSetting = await this.biometricRepo.getSystemSetting('biometric_offline_alert_enabled');
      if (enabledSetting?.value === 'false') return;

      const threshSetting = await this.biometricRepo.getSystemSetting('biometric_offline_threshold_minutes');
      const thresholdMinutes = Number.parseInt(threshSetting?.value || '60', 10) || 60;

      // Guard: Check Cambodia working hours (06:00 to 19:00 UTC+7)
      const nowPnh = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh' }));
      const currentHour = nowPnh.getHours();
      if (currentHour < 6 || currentHour >= 19) return;

      const devices = await this.biometricRepo.findDevicesForWatchdog();
      if (!devices || devices.length === 0) return;

      const now = Date.now();

      const offlineDevices = devices
        .filter((dev) => dev.status !== 'inactive' && !dev.alerted_offline && dev.last_sync_at)
        .map((dev) => ({
          dev,
          elapsedMinutes: Math.floor((now - new Date(dev.last_sync_at!).getTime()) / 60000),
        }))
        .filter(({ elapsedMinutes }) => elapsedMinutes >= thresholdMinutes);

      if (offlineDevices.length === 0) return;

      const results = await Promise.allSettled(
        offlineDevices.map(async ({ dev, elapsedMinutes }) => {
          logger.warn(`[ZKTeco Watchdog] Device ${dev.device_name} is OFFLINE for ${elapsedMinutes}m. Dispatching alert...`);

          await this.biometricRepo.updateDevice(dev.id, {
            status: 'offline',
            alerted_offline: true,
            last_offline_alert_at: new Date(),
          });

          await this.sendDeviceTelegramNotification(this.buildOfflineAlertMessage(dev, elapsedMinutes));
        }),
      );

      results.forEach((result, i) => {
        if (result.status === 'rejected') {
          const reason: any = result.reason;
          logger.error(
            `[ZKTeco Watchdog] Failed to process offline device ${offlineDevices[i].dev.device_name}:`,
            reason?.message || reason,
          );
        }
      });
    } catch (err: any) {
      logger.error('[ZKTeco Watchdog] Error checking device health:', err?.message || err);
    }
  }

  /**
   * Builds the Telegram offline alert message for a device
   */
  private buildOfflineAlertMessage(dev: any, elapsedMinutes: number): string {
    const branchName = dev.branches?.name || 'Branch Office';
    const lastSeenFormatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Phnom_Penh',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(dev.last_sync_at));

    return [
      '⚠️ <b>Biometric Device Offline Alert</b>',
      '',
      `📍 <b>Location / Branch:</b> ${branchName}`,
      `📟 <b>Device:</b> ${dev.device_name} (<code>${dev.device_serial || 'N/A'}</code>)`,
      `🕒 <b>Last Heartbeat:</b> ${lastSeenFormatted} (<b>${elapsedMinutes} mins ago</b>)`,
      '',
      '🔴 <b>Action Required:</b>',
      '• Check power to the ZKTeco terminal and router.',
      '• Verify 4G SIM mobile credit/data connectivity.',
      '• Ensure Ethernet cable is connected tightly.',
    ].join('\n');
  }
}
