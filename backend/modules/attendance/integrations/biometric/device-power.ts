/** Turning a terminal off and on by hand, and the status that follows from it. */
import { prisma } from '../../../../config/database.js';
import type { ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ownDevice } from './terminal-enrollment.service.js';

export type ConnectionStatus = 'off' | 'waiting' | 'online' | 'offline';

/** Worked out when asked, so it does not depend on the alert job having run. */
export function connectionStatus(
  device: { disabled_at: Date | null; last_sync_at: Date | null }, limitMinutes: number, now = Date.now(),
): ConnectionStatus {
  if (device.disabled_at) return 'off';
  if (!device.last_sync_at) return 'waiting';
  return now - device.last_sync_at.getTime() <= limitMinutes * 60_000 ? 'online' : 'offline';
}

/** Turning on starts over at "waiting": only a new contact from the machine makes it online. */
export async function setDevicePower(id: string, on: boolean, access: ModuleAccess, actor: { email?: string; role?: string }) {
  const device = await ownDevice(id, access);
  if (on === !device.disabled_at) return device;
  return prisma.$transaction(async (tx) => {
    const updated = await tx.biometric_devices.update({
      where: { id },
      data: {
        disabled_at: on ? null : new Date(), status: 'offline', alerted_offline: false,
        ...(on ? { last_sync_at: null } : {}), updated_at: new Date(),
      },
    });
    await tx.audit_logs.create({ data: {
      module: 'settings', action: 'updated', entity_type: 'biometric_device', entity_id: id,
      actor_name: actor.email || 'Unknown', actor_role: actor.role || 'Staff', branch_id: device.branch_id,
      description: `Turned ${on ? 'on' : 'off'} terminal "${device.device_name}"`,
    } });
    return updated;
  });
}
