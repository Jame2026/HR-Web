// No database: prisma is replaced by an in-memory stand-in.
import assert from 'node:assert/strict';
import test from 'node:test';

type Log = { id: string; device_serial: string; biometric_user_id: string; punch_time: Date; processed: boolean };
const logs: Log[] = [];
const staff = [
  { id: 'a', biometric_user_id: '007' as string | null },
  { id: 'b', biometric_user_id: null as string | null },
  { id: 'c', biometric_user_id: '041' as string | null }, // not part of the sync
];
const power = { off: null as Date | null };
const db = {
  $executeRaw: async () => 1,
  $transaction: async (run: (tx: unknown) => unknown) => run(db),
  biometric_devices: { findUnique: async () => ({ disabled_at: power.off }) },
  biometric_raw_logs: {
    findMany: async ({ where }: { where: { device_serial: string; punch_time: { in: Date[] } } }) => logs.filter((log) =>
      log.device_serial === where.device_serial && where.punch_time.in.some((time) => time.getTime() === log.punch_time.getTime())),
    createMany: async ({ data }: { data: Log[] }) => { logs.push(...data); return { count: data.length }; },
  },
  employees: {
    findMany: async ({ where }: { where: { id?: { in: string[] } } }) => staff
      .filter((row) => (where.id?.in ? where.id.in.includes(row.id) : row.biometric_user_id !== null))
      .map((row) => ({ ...row })),
    update: async ({ where, data }: { where: { id: string }; data: { biometric_user_id: string } }) => {
      staff.find((row) => row.id === where.id)!.biometric_user_id = data.biometric_user_id;
    },
  },
};
(globalThis as unknown as { prisma: unknown }).prisma = db;
const { storeNewPunches } = await import('../integrations/biometric/punch-ingest.js');
const { assignMissingPins } = await import('../integrations/biometric/terminal-enrollment.service.js');
const { connectionStatus } = await import('../integrations/biometric/device-power.js');
const { enrollmentStatus } = await import('../integrations/biometric/enrollment-status.js');

const punch = (userId: string, timestamp: string) => ({ userId, timestamp, punchType: 0, verifyType: 1, deviceSerial: 'SN1' });

test('the same punch is stored once, within a batch and across resends', async () => {
  const batch = [punch('7', '2026-01-05 08:00:00'), punch('7', '2026-01-05 08:00:00'), punch('8', '2026-01-05 08:00:00')];
  assert.equal((await storeNewPunches('SN1', batch)).length, 2);
  assert.equal((await storeNewPunches('SN1', batch)).length, 2, 'unapplied punches are tried again');
  assert.equal(logs.length, 2);
  logs.forEach((log) => { log.processed = true; });
  assert.equal((await storeNewPunches('SN1', batch)).length, 0);
  assert.equal((await storeNewPunches('SN1', [punch('7', '2026-01-05 17:00:00')])).length, 1);
  assert.equal(logs.length, 3);
  assert.equal(logs[0].punch_time.toISOString(), '2026-01-05T01:00:00.000Z');
});

test('a turned-off device keeps punches but none are applied, even after it is turned on', async () => {
  power.off = new Date();
  const batch = [punch('9', '2026-01-06 08:00:00')];
  assert.equal((await storeNewPunches('SN1', batch)).length, 0);
  assert.equal((logs.at(-1) as Log & { rejected_reason?: string }).rejected_reason, 'Device turned off');
  power.off = null;
  assert.equal((await storeNewPunches('SN1', batch)).length, 0);
});

test('status follows the switch first, then the last contact', () => {
  const now = Date.now();
  const seen = (minutes: number) => new Date(now - minutes * 60_000);
  assert.equal(connectionStatus({ disabled_at: new Date(), last_sync_at: seen(0) }, 60, now), 'off');
  assert.equal(connectionStatus({ disabled_at: null, last_sync_at: null }, 60, now), 'waiting');
  assert.equal(connectionStatus({ disabled_at: null, last_sync_at: seen(59) }, 60, now), 'online');
  assert.equal(connectionStatus({ disabled_at: null, last_sync_at: seen(61) }, 60, now), 'offline');
});

test('an employee is only on a device after the machine answers', () => {
  const then = new Date('2026-01-01');
  const later = new Date('2026-01-02');
  const link = (state: string, updated_at = then) => ({ state, updated_at });
  assert.equal(enrollmentStatus(false, undefined, undefined), 'no_pin');
  assert.equal(enrollmentStatus(true, undefined, undefined), 'not_added');
  assert.equal(enrollmentStatus(true, link('adding'), later), 'waiting');
  assert.equal(enrollmentStatus(true, link('added'), undefined), 'on_device');
  assert.equal(enrollmentStatus(true, link('added'), later), 'ready');
  assert.equal(enrollmentStatus(true, link('removed', later), then), 'not_added');
  assert.equal(enrollmentStatus(true, link('failed'), later), 'failed');
});

test('a new PIN comes after the highest in the company, not only in the selection', async () => {
  const { pins, assigned } = await assignMissingPins(['a', 'b']);
  assert.equal(assigned, 1);
  assert.equal(pins.get('a'), '007');
  assert.equal(pins.get('b'), '042');
  assert.equal((await assignMissingPins(['b'])).assigned, 0, 'an assigned PIN is not replaced');
});
