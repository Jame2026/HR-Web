/** Applies a terminal's answer to the request it was given. */
import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';
import { ack } from './migration-lifecycle.service.js';

export async function applyCommandAnswer(deviceSerial: string, commandId: bigint, returnCode: number) {
  const migration = await prisma.biometric_device_commands.findFirst({
    where: { id: commandId, device_serial: deviceSerial, migration_item_id: { not: null } }, select: { id: true },
  });
  if (migration) {
    await ack(commandId, returnCode);
    return;
  }
  const succeeded = returnCode === 0;
  // Matching the serial too means one terminal cannot answer for another.
  const answered = await prisma.biometric_device_commands.updateMany({
    where: { id: commandId, device_serial: deviceSerial },
    data: { status: succeeded ? 'success' : 'failed', return_code: returnCode, completed_at: new Date() },
  });
  if (!answered.count) {
    logger.warn(`[ZKTeco ADMS] Ignored an answer from ${deviceSerial} for command ${commandId} it was not given.`);
    return;
  }
  const link = await prisma.device_employees.findFirst({ where: { command_id: commandId }, select: { id: true, state: true } });
  if (!link) return;
  const removing = link.state === 'removing';
  // A failed removal leaves the employee on the device, so the action offered stays "Remove".
  const state = succeeded ? (removing ? 'removed' : 'added') : (removing ? 'added' : 'failed');
  await prisma.device_employees.update({
    where: { id: link.id },
    data: { state, error_message: succeeded ? null : `The device returned error ${returnCode}`, updated_at: new Date() },
  });
}
