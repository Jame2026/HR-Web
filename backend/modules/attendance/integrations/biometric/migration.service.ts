/** Starting, reading and cancelling a copy of users and fingerprints from one terminal to another. */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { logEnrollment, type Actor } from './device-enrollment.service.js';
import { templateKey } from './migration-crypto.js';
import { closeRun, expireInside, expireMigrations, queueCommands, withMigrationLock } from './migration-lifecycle.service.js';
import { ACTIVE_STATUSES, isFinalStatus, type MigrationStatus } from './migration-state.js';
import { devicePin } from './terminal-commands.js';
import { ownDevice } from './terminal-enrollment.service.js';

const EMPLOYED = ['active', 'onboarding', 'probation'];
const RUN_LIFETIME_MS = 24 * 60 * 60 * 1000;

type Device = Awaited<ReturnType<typeof ownDevice>>;

/** Never selects the payload. Items are limited to employees the caller may see. */
const runView = (access: ModuleAccess) => ({
  id: true, status: true, actor_name: true, actor_role: true,
  created_at: true, updated_at: true, completed_at: true, expires_at: true,
  source_device: { select: { id: true, device_name: true, branch_id: true } },
  target_device: { select: { id: true, device_name: true, branch_id: true } },
  items: {
    where: access.global ? {} : { employee: { branch_id: access.branchId } },
    select: {
      id: true, employee_id: true, pin: true, status: true, error: true, updated_at: true,
      employee: { select: { first_name: true, last_name: true } },
    },
    orderBy: { pin: 'asc' },
  },
}) satisfies Prisma.device_migration_runsSelect;

/**
 * The employees known on the source terminal (added to it, punched on it, or assigned to its work location),
 * each with the PIN they have there. `unmatched` counts PINs and employees that cannot be paired one to one.
 */
async function sourceEmployees(tx: Prisma.TransactionClient, source: Device, target: Device, access: ModuleAccess) {
  const [links, punches, targetLinks] = await Promise.all([
    tx.device_employees.findMany({ where: { device_id: source.id } }),
    tx.biometric_raw_logs.groupBy({ by: ['biometric_user_id'], where: { device_serial: source.device_serial } }),
    tx.device_employees.findMany({ where: { device_id: target.id, state: { not: 'removed' } } }),
  ]);
  const removed = new Set(links.filter((link) => link.state === 'removed').map((link) => link.employee_id));
  const linked = new Map(links.filter((link) => link.state === 'added' || link.state === 'adding')
    .map((link) => [link.employee_id, link.pin]));
  const punchPins = new Set(punches.map((row) => devicePin(row.biometric_user_id)));

  // Everyone, including leavers and other BUs: a PIN they still hold must never be given to someone else.
  const employees = await tx.employees.findMany({
    where: {
      OR: [
        { id: { in: [...linked.keys()] } },
        // Stored PINs may have leading zeros, so they are compared after normalising.
        { biometric_user_id: { not: null } },
        ...(source.work_location_id ? [{ default_work_location_id: source.work_location_id }] : []),
      ],
    },
    select: {
      id: true, biometric_user_id: true, default_work_location_id: true,
      deleted_at: true, status: true, branch_id: true,
    },
  });

  const owners = new Map<string, Set<string>>();
  const claim = (pin: string | null, id: string) => {
    if (pin) owners.set(pin, (owners.get(pin) ?? new Set()).add(id));
  };
  for (const link of [...links, ...targetLinks]) {
    if (link.state !== 'removed') claim(devicePin(link.pin), link.employee_id);
  }
  for (const employee of employees) claim(devicePin(employee.biometric_user_id), employee.id);

  // A second ID for someone already on the target would leave the first one there, no longer tracked.
  const targetPins = new Map(targetLinks.map((link) => [link.employee_id, devicePin(link.pin)]));

  const matched: Array<{ employeeId: string; pin: string }> = [];
  const unmatched = new Set<string>();
  const byPin = new Set<string>();
  for (const employee of employees) {
    if (removed.has(employee.id)) continue;
    const own = devicePin(employee.biometric_user_id);
    const atLocation = source.work_location_id !== null && employee.default_work_location_id === source.work_location_id;
    if (!linked.has(employee.id) && !atLocation && !(own && punchPins.has(own))) continue;
    const pin = devicePin(linked.get(employee.id)) ?? own;
    const eligible = !employee.deleted_at && EMPLOYED.includes(employee.status ?? '')
      && (access.global || employee.branch_id === access.branchId);
    if (!pin || !eligible || owners.get(pin)?.size !== 1
      || (targetPins.has(employee.id) && targetPins.get(employee.id) !== pin)) {
      unmatched.add(pin ?? `employee:${employee.id}`);
      continue;
    }
    byPin.add(pin);
    matched.push({ employeeId: employee.id, pin });
  }
  const removedPins = new Set(links.filter((link) => link.state === 'removed').map((link) => devicePin(link.pin)));
  for (const row of punches) {
    const pin = devicePin(row.biometric_user_id);
    if (!pin) unmatched.add(`punch:${row.biometric_user_id}`);
    else if (!byPin.has(pin) && !removedPins.has(pin)) unmatched.add(pin);
  }
  return { matched, unmatched: unmatched.size };
}

export async function start(sourceDeviceId: string, targetDeviceId: string, access: ModuleAccess, actor: Actor) {
  if (sourceDeviceId === targetDeviceId) throw new ValidationError('Choose two different terminals');
  const source = await ownDevice(sourceDeviceId, access);
  const target = await ownDevice(targetDeviceId, access);
  if (source.disabled_at || target.disabled_at) throw new ConflictError('A turned-off terminal cannot be used');
  try {
    templateKey();
  } catch (error) {
    throw new ConflictError((error as Error).message);
  }

  const result = await withMigrationLock(async (tx, closed) => {
    await expireInside(tx, closed);
    const ids = [source.id, target.id];
    const busy = await tx.device_migration_runs.count({
      where: { status: { in: ACTIVE_STATUSES }, OR: [{ source_device_id: { in: ids } }, { target_device_id: { in: ids } }] },
    });
    if (busy) throw new ConflictError('One of these terminals is already in a migration');
    const { matched, unmatched } = await sourceEmployees(tx, source, target, access);
    if (!matched.length) throw new ValidationError('No employees with a device user ID were found on the source terminal');

    const run = await tx.device_migration_runs.create({
      data: {
        source_device_id: source.id, target_device_id: target.id,
        actor_name: actor.email || 'Unknown', actor_role: actor.role || 'Staff',
        expires_at: new Date(Date.now() + RUN_LIFETIME_MS),
        items: { create: matched.map(({ employeeId, pin }) => ({ employee_id: employeeId, pin })) },
      },
      include: { items: { select: { id: true, employee_id: true } } },
    });
    await queueCommands(tx, source.device_serial, run.items.flatMap(({ id }) => [
      { itemId: id, step: 'query_user' as const }, { itemId: id, step: 'query_fp' as const },
    ]));
    return { id: run.id, employeeIds: run.items.map((item) => item.employee_id), unmatched };
  });

  await logEnrollment(
    actor, source, `Started device migration to ${target.device_name}, ${result.unmatched} unmatched`, result.employeeIds,
  );
  return { id: result.id, employees: result.employeeIds.length, unmatched: result.unmatched };
}

/** Runs whose two terminals are both inside the caller's BU. */
export async function list(access: ModuleAccess) {
  await expireMigrations();
  const branch = { branch_id: access.branchId };
  return prisma.device_migration_runs.findMany({
    where: access.global ? {} : { source_device: branch, target_device: branch },
    select: runView(access), orderBy: { created_at: 'desc' }, take: 50,
  });
}

export async function get(id: string, access: ModuleAccess) {
  await expireMigrations();
  const run = await prisma.device_migration_runs.findUnique({ where: { id }, select: runView(access) });
  if (!run) throw new NotFoundError('Migration not found');
  for (const device of [run.source_device, run.target_device]) {
    assertRecordAccess(access, { branchId: device.branch_id }, { allowOwn: false });
  }
  return run;
}

export async function cancel(id: string, access: ModuleAccess, actor: Actor) {
  await get(id, access);
  await withMigrationLock(async (tx, closed) => {
    await expireInside(tx, closed);
    const run = await tx.device_migration_runs.findUniqueOrThrow({ where: { id } });
    if (isFinalStatus(run.status as MigrationStatus)) throw new ConflictError('This migration has already finished');
    await closeRun(tx, closed, run, 'cancelled', actor);
  });
  return get(id, access);
}
