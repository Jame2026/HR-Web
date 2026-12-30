// Real migration services over the fake database, plus a pretend source and target terminal.
import { randomBytes } from 'node:crypto';
import { db, reset, rows, tables } from './device-migration-fake.js';

(globalThis as unknown as { prisma: unknown }).prisma = db;
process.env.DEVICE_TEMPLATE_KEY = randomBytes(32).toString('base64');
export const service = await import('../integrations/biometric/migration.service.js');
export const lifecycle = await import('../integrations/biometric/migration-lifecycle.service.js');
export { rows, tables };

type Access = Parameters<typeof service.list>[0];
const access = (branchId: string) => ({ global: false, hasModule: true, branchId, employeeId: null }) as unknown as Access;
export const hr = access('bu1');
export const otherHr = access('bu2');
export const actor = { email: 'hr@example.test', role: 'HR' };

export const PASSWORD = 'pw-SECRET';
export const template = (pin: string, fingerId: number) => Buffer.from(`finger-${pin}-${fingerId}-SECRET`).toString('base64');

export const employee = (id: string, pin: string | null, extra: Record<string, unknown> = {}) => ({
  id, first_name: id, last_name: 'Test', biometric_user_id: pin, default_work_location_id: 'gate',
  deleted_at: null, status: 'active', branch_id: 'bu1', ...extra,
});
/** A staff member who is not at the source's location and never used it. */
export const elsewhere = { default_work_location_id: 'far' };

export function setup(...staff: ReturnType<typeof employee>[]) {
  reset();
  const device = (id: string, serial: string, location: string) => ({
    id, device_serial: serial, device_name: id, branch_id: 'bu1', work_location_id: location, disabled_at: null,
  });
  rows('biometric_devices').push(device('source', 'SRC', 'gate'), device('target', 'DST', 'door'));
  rows('employees').push(...staff);
}

export const start = () => service.start('source', 'target', hr, actor);

export type Target = { users: Set<string>; fingers: Map<string, string> };
type Faults = { refuseUser?: boolean; refuseFinger?: number };

const pinOf = (line: string) => /PIN=(\d+)/.exec(line)![1];

/**
 * Delivers one terminal's queued commands in order. Marking a command 'sent', or 'cancelled' when there is
 * nothing to send, imitates biometric.service, which is not under test here.
 */
async function poll(serial: string, answer: (line: string) => Promise<number>) {
  const lines: string[] = [];
  for (;;) {
    const next = rows('biometric_device_commands').find((row) => row.device_serial === serial && row.status === 'pending');
    if (!next) return lines;
    const line = await lifecycle.render(next as never);
    next.status = line === null ? 'cancelled' : 'sent';
    if (line === null) continue;
    lines.push(line);
    await lifecycle.ack(next.id, await answer(line));
  }
}

/** The source holds two fingers for every user it is asked about. */
export const runSource = () => poll('SRC', async (line) => {
  const pin = pinOf(line);
  const body = line.startsWith('DATA QUERY USERINFO')
    ? `USER PIN=${pin}\tName=User ${pin}\tPri=0\tPasswd=${PASSWORD}\tCard=\tGrp=1`
    : [0, 1].map((id) => `FP PIN=${pin}\tFID=${id}\tSize=${template(pin, id).length}\tValid=1\tTMP=${template(pin, id)}`).join('\n');
  await lifecycle.upload('SRC', body);
  return 0;
});

export async function runTarget(faults: Faults = {}) {
  const target: Target = { users: new Set(), fingers: new Map() };
  await poll('DST', async (line) => {
    const pin = pinOf(line);
    if (line.startsWith('DATA UPDATE USERINFO')) {
      if (faults.refuseUser) return -1;
      target.users.add(pin);
      return 0;
    }
    const finger = Number(/FID=(\d)/.exec(line)![1]);
    if (faults.refuseFinger === finger) return -1;
    target.fingers.set(`${pin}:${finger}`, /TMP=([^\t]+)/.exec(line)![1]);
    return 0;
  });
  return target;
}
