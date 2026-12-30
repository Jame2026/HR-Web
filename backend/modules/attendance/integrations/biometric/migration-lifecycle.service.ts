/** A running migration: upload, command delivery, answers and expiry. Every change is one locked transaction. */
import type { biometric_device_commands, device_migration_runs, Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { logEnrollment, type Actor } from './device-enrollment.service.js';
import { decryptPayload, encryptPayload } from './migration-crypto.js';
import {
  parseOperlogUpload, renderMigrationCommand, type MigrationPayload, type MigrationStep, type MigrationTemplate, type MigrationUser,
} from './migration-protocol.js';
import {
  ACTIVE_STATUSES, isFinalStatus, isRunExpired, itemTransition, runStatusFromItems, runTransition, type MigrationStatus,
} from './migration-state.js';
import { devicePin } from './terminal-commands.js';

type Tx = Prisma.TransactionClient;
/** A run that reached a final state, to be written to the audit log once the change is committed. */
type Closed = { run: device_migration_runs; status: MigrationStatus; actor?: Actor };
/** Templates can arrive before their user line, so the user is optional while collecting. */
type Collected = { user?: MigrationUser; templates: MigrationTemplate[] };

const UNANSWERED = ['pending', 'sent'];

export async function withMigrationLock<T>(work: (tx: Tx, closed: Closed[]) => Promise<T>): Promise<T> {
  const closed: Closed[] = [];
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('device_migration'))`;
    return work(tx, closed);
  }, { timeout: 30_000 });
  for (const { run, status, actor } of closed) {
    const device = await prisma.biometric_devices.findUnique({ where: { id: run.target_device_id } });
    if (!device) continue;
    const items = await prisma.device_migration_items.findMany({ where: { run_id: run.id }, select: { employee_id: true } });
    await logEnrollment(
      actor ?? { email: run.actor_name, role: run.actor_role ?? undefined },
      device, `Device migration ${status}`, items.map((item) => item.employee_id),
    );
  }
  return result;
}

export function queueCommands(
  tx: Tx, serial: string, commands: Array<{ itemId: string; step: MigrationStep; fingerId?: number }>,
) {
  return tx.biometric_device_commands.createMany({
    data: commands.map(({ itemId, step, fingerId }) => ({
      device_serial: serial, command: step, migration_item_id: itemId, migration_step: step, finger_id: fingerId ?? null,
    })),
  });
}

const dropCommands = (tx: Tx, where: Prisma.biometric_device_commandsWhereInput) =>
  tx.biometric_device_commands.deleteMany({ where: { ...where, status: { in: UNANSWERED } } });

/** Cancels or expires an active run: its active items lose their payload and unanswered commands. */
export async function closeRun(
  tx: Tx, closed: Closed[], run: device_migration_runs, status: 'cancelled' | 'expired', actor?: Actor,
) {
  const from = run.status as MigrationStatus;
  const data = runTransition(from, status);
  // Either active item status may be cancelled or expired, with the same fields.
  await tx.device_migration_items.updateMany({
    where: { run_id: run.id, status: { in: ACTIVE_STATUSES } }, data: itemTransition('collecting', status),
  });
  await dropCommands(tx, { migration_item: { run_id: run.id } });
  await tx.device_migration_runs.update({ where: { id: run.id }, data });
  closed.push({ run, status, actor });
}

const dueRuns = () => ({ status: { in: ACTIVE_STATUSES }, expires_at: { lte: new Date() } });

export async function expireInside(tx: Tx, closed: Closed[]) {
  const due = await tx.device_migration_runs.findMany({ where: dueRuns() });
  for (const run of due) await closeRun(tx, closed, run, 'expired');
}

export async function expireMigrations() {
  if (await prisma.device_migration_runs.count({ where: dueRuns() })) await withMigrationLock(expireInside);
}

const readPayload = (payload: string | null, itemId: string): Collected =>
  payload ? JSON.parse(decryptPayload(payload, itemId)) as Collected : { templates: [] };

/** Merges the source's USER and FP lines into its run. Repeated uploads change nothing; unknown PINs are ignored. */
export async function upload(serial: string, body: string) {
  const collecting = await prisma.device_migration_items.count({
    where: { status: 'collecting', run: { status: { in: ACTIVE_STATUSES }, source_device: { device_serial: serial } } },
  });
  if (!collecting) return { updated: 0, rejected: [] };
  const { users, templates, rejected } = parseOperlogUpload(body);
  if (!users.length && !templates.length) return { updated: 0, rejected };
  const updated = await withMigrationLock(async (tx, closed) => {
    await expireInside(tx, closed);
    const items = await tx.device_migration_items.findMany({
      where: { status: 'collecting', run: { status: { in: ACTIVE_STATUSES }, source_device: { device_serial: serial } } },
    });
    let count = 0;
    for (const item of items) {
      const mine = (entry: { pin: string }) => devicePin(entry.pin) === item.pin;
      const user = users.filter(mine).at(-1);
      const fingers = templates.filter(mine);
      if (!user && !fingers.length) continue;
      const before = readPayload(item.payload, item.id);
      const byFinger = new Map(before.templates.map((entry) => [entry.fingerId, entry]));
      for (const entry of fingers) byFinger.set(entry.fingerId, { ...entry, pin: item.pin });
      const after: Collected = {
        user: user ? { ...user, pin: item.pin } : before.user,
        templates: [...byFinger.values()].sort((a, b) => a.fingerId - b.fingerId),
      };
      if (JSON.stringify(after) === JSON.stringify(before)) continue;
      await tx.device_migration_items.update({
        where: { id: item.id }, data: { payload: encryptPayload(JSON.stringify(after), item.id), updated_at: new Date() },
      });
      count += 1;
    }
    return count;
  });
  return { updated, rejected };
}

/** The line to send for a queued migration command, or null when it must no longer be sent. */
export async function render(command: biometric_device_commands): Promise<string | null> {
  if (!command.migration_item_id || !command.migration_step) return null;
  const item = await prisma.device_migration_items.findUnique({
    where: { id: command.migration_item_id }, include: { run: true },
  });
  if (!item) return null;
  const step = command.migration_step as MigrationStep;
  const wanted: MigrationStatus = step.startsWith('query') ? 'collecting' : 'sending';
  const run = { status: item.run.status as MigrationStatus, expires_at: item.run.expires_at };
  if (item.status !== wanted || isFinalStatus(run.status) || isRunExpired(run)) return null;
  const payload = wanted === 'sending' ? readPayload(item.payload, item.id) as MigrationPayload : null;
  return renderMigrationCommand(step, item.pin, command.finger_id, payload);
}

async function moveItem(tx: Tx, id: string, from: MigrationStatus, to: MigrationStatus, error: string | null = null) {
  await tx.device_migration_items.update({ where: { id }, data: itemTransition(from, to, error) });
  if (isFinalStatus(to)) await dropCommands(tx, { migration_item_id: id });
}

/** Moves an item on once its answers allow it. */
async function advanceItem(tx: Tx, itemId: string) {
  const item = await tx.device_migration_items.findUniqueOrThrow({
    where: { id: itemId }, include: { commands: true, run: { include: { target_device: true } } },
  });
  const answered = (step: MigrationStep) => item.commands.filter((row) => row.migration_step === step);
  const done = (rows: biometric_device_commands[]) => rows.every((row) => !UNANSWERED.includes(row.status));
  const failed = (rows: biometric_device_commands[]) => rows.some((row) => row.status !== 'success');
  const queries = [...answered('query_user'), ...answered('query_fp')];

  if (item.status === 'collecting') {
    if (queries.length < 2 || !done(queries)) return;
    const { user, templates } = readPayload(item.payload, item.id);
    if (!user) return moveItem(tx, item.id, 'collecting', 'failed', 'The source terminal sent no user data');
    await moveItem(tx, item.id, 'collecting', 'sending');
    await queueCommands(tx, item.run.target_device.device_serial, [
      { itemId: item.id, step: 'update_user' },
      ...templates.map(({ fingerId }) => ({ itemId: item.id, step: 'update_fp' as const, fingerId })),
    ]);
  } else if (item.status === 'sending') {
    const userRows = answered('update_user');
    if (!userRows.length || !done(userRows)) return;
    if (failed(userRows)) return moveItem(tx, item.id, 'sending', 'failed', 'The target terminal refused the user');
    const fingers = answered('update_fp');
    if (!done(fingers)) return;
    const problem = !fingers.length ? 'No fingerprint templates were received'
      : failed(fingers) ? 'The target terminal refused a fingerprint'
      : failed(queries) ? 'The source terminal could not send everything' : null;
    await moveItem(tx, item.id, 'sending', problem ? 'partial' : 'completed', problem);
  }
}

/** Once the target accepts a user, removal and offboarding have to know, even if the run is cancelled later. */
async function linkOnTarget(tx: Tx, deviceId: string, employeeId: string, pin: string) {
  const link = { pin, state: 'added', command_id: null, error_message: null, updated_at: new Date() };
  const key = { device_id: deviceId, employee_id: employeeId };
  await tx.device_employees.upsert({ where: { device_id_employee_id: key }, create: { ...key, ...link }, update: link });
}

async function advanceRun(tx: Tx, closed: Closed[], runId: string) {
  const run = await tx.device_migration_runs.findUniqueOrThrow({
    where: { id: runId }, include: { items: { select: { status: true } } },
  });
  const from = run.status as MigrationStatus;
  const to = runStatusFromItems(run.items.map((item) => item.status as MigrationStatus));
  // A run stays 'collecting' while any item is, even if others are already being sent.
  if (from === to || isFinalStatus(from)) return;
  await tx.device_migration_runs.update({ where: { id: runId }, data: runTransition(from, to) });
  if (isFinalStatus(to)) closed.push({ run, status: to });
}

/**
 * A terminal's answer to a command: a negative return code is a failure. Returns false when the command
 * is not a migration command. The caller must have checked that the command belongs to the answering terminal.
 */
export async function ack(commandId: bigint, returnCode: number): Promise<boolean> {
  return withMigrationLock(async (tx, closed) => {
    await expireInside(tx, closed);
    const command = await tx.biometric_device_commands.findUnique({ where: { id: commandId }, include: { migration_item: { include: { run: true } } } });
    if (!command?.migration_item) return false;
    // The answer may already be recorded (a repeat, or command-answer.ts ran first); advancing is idempotent.
    if (UNANSWERED.includes(command.status)) {
      await tx.biometric_device_commands.update({
        where: { id: commandId },
        data: { status: returnCode < 0 ? 'failed' : 'success', return_code: returnCode, completed_at: new Date() },
      });
      const { run, employee_id, pin } = command.migration_item;
      if (command.migration_step === 'update_user' && returnCode >= 0) {
        await linkOnTarget(tx, run.target_device_id, employee_id, pin);
      }
    }
    await advanceItem(tx, command.migration_item.id);
    await advanceRun(tx, closed, command.migration_item.run_id);
    return true;
  });
}
