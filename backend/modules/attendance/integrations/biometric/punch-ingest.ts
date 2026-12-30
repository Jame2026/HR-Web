/** Stores punches before the terminal is told "OK", once each. */
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../../config/database.js';
import type { RawPunchRecord } from '../../types/biometric.types.js';
import { punchLocalTime } from './punch-time.js';

export interface StoredPunch {
  rawLogId: string;
  punch: RawPunchRecord;
}

const punchKey = (userId: string, time: Date) => `${userId}|${time.getTime()}`;

/**
 * Saves the punches not seen before from this device. Returns, in the order sent, those still to be
 * applied: new ones, and resent ones that never reached attendance.
 */
export async function storeNewPunches(deviceSerial: string, punches: RawPunchRecord[]): Promise<StoredPunch[]> {
  const timed = punches.flatMap((punch) => {
    const time = punch.userId && punch.timestamp ? punchLocalTime(punch.timestamp)?.punchDate : undefined;
    return time && !Number.isNaN(time.getTime()) ? [{ punch, time }] : [];
  });
  if (!timed.length) return [];

  return prisma.$transaction(async (tx) => {
    // A resend can arrive while the first batch is still being saved.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`punches:${deviceSerial}`}))`;
    const existing = await tx.biometric_raw_logs.findMany({
      where: { device_serial: deviceSerial, punch_time: { in: timed.map((row) => row.time) } },
      select: { id: true, biometric_user_id: true, punch_time: true, processed: true, rejected_reason: true },
    });
    const device = await tx.biometric_devices.findUnique({ where: { device_serial: deviceSerial }, select: { disabled_at: true } });
    // Kept so nothing is lost, but never counted as attendance.
    const rejected = device?.disabled_at ? 'Device turned off' : null;
    const stored = new Map(existing.map((row) => [punchKey(row.biometric_user_id, row.punch_time), row]));
    const fresh: Array<(typeof timed)[number] & StoredPunch> = [];
    const toApply: StoredPunch[] = [];
    const inBatch = new Set<string>();
    for (const row of timed) {
      const key = punchKey(String(row.punch.userId), row.time);
      if (inBatch.has(key)) continue;
      inBatch.add(key);
      const before = stored.get(key);
      if (before?.processed || before?.rejected_reason) continue;
      const rawLogId = before?.id ?? randomUUID();
      if (!before) fresh.push({ ...row, rawLogId });
      if (!rejected) toApply.push({ rawLogId, punch: row.punch });
    }

    if (fresh.length) {
      await tx.biometric_raw_logs.createMany({
        data: fresh.map(({ rawLogId, punch, time }) => ({
          id: rawLogId,
          device_serial: deviceSerial,
          biometric_user_id: String(punch.userId),
          punch_time: time,
          punch_state: punch.punchType ?? 0,
          verify_type: punch.verifyType ?? 1,
          processed: false,
          rejected_reason: rejected,
        })),
      });
    }
    return toApply;
  }, { timeout: 30_000 });
}

export async function markPunchProcessed(rawLogId: string, attendanceRecordId: string) {
  await prisma.biometric_raw_logs.update({
    where: { id: rawLogId },
    data: { processed: true, attendance_record_id: attendanceRecordId },
  });
}
