/** The Employee On Devices page: who is on which terminal, and the requests that change it. */
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { offlineMinutes } from './clock-locations.js';
import { connectionStatus } from './device-power.js';
import { enrollmentStatus } from './enrollment-status.js';
import { deleteUserCommand, devicePin, employeeDeviceName, userInfoCommand } from './terminal-commands.js';
import { assignMissingPins, ownDevice } from './terminal-enrollment.service.js';

const ACTIVE = ['active', 'onboarding', 'probation'];
/** ZKTeco verify types for a finger and a face scan. */
const SCAN_TYPES = [1, 15];

export interface Actor { email?: string; role?: string }

type Device = Awaited<ReturnType<typeof ownDevice>>;

export async function logEnrollment(actor: Actor, device: Device, description: string, employeeIds: string[]) {
  await prisma.audit_logs.create({ data: {
    module: 'settings', action: 'processed', entity_type: 'biometric_device', entity_id: device.id,
    actor_name: actor.email || 'Unknown', actor_role: actor.role || 'Staff', branch_id: device.branch_id,
    description: `${description} (${device.device_name})`, metadata: { employee_ids: employeeIds },
  } });
}

async function loadRecords(access: ModuleAccess) {
  const branch = access.global ? {} : { branch_id: access.branchId };
  const devices = await prisma.biometric_devices.findMany({
    where: { ...branch, disabled_at: null }, orderBy: { device_name: 'asc' },
    include: { branches: { select: { name: true } }, work_locations: { select: { clock_in_type: true } } },
  });
  const links = await prisma.device_employees.findMany({ where: { device_id: { in: devices.map((device) => device.id) } } });
  const [employees, scans, limit] = await Promise.all([
    prisma.employees.findMany({
      where: {
        OR: [
          { deleted_at: null, status: { in: ACTIVE }, ...branch },
          { id: { in: links.map((link) => link.employee_id) }, ...branch },
        ],
      },
      select: {
        id: true, first_name: true, last_name: true, kh_name: true, employee_code: true, department: true,
        status: true, deleted_at: true, branch_id: true, biometric_user_id: true, branches: { select: { name: true } },
      },
    }),
    prisma.biometric_raw_logs.groupBy({
      by: ['device_serial', 'biometric_user_id', 'verify_type'],
      where: { device_serial: { in: devices.map((device) => device.device_serial) }, verify_type: { in: SCAN_TYPES }, rejected_reason: null },
      _max: { punch_time: true },
    }),
    offlineMinutes(),
  ]);
  return { devices, links, employees, scans, limit };
}

type Records = Awaited<ReturnType<typeof loadRecords>>;

function deviceRows(records: Records, device: Records['devices'][number]) {
  const links = new Map(records.links.filter((link) => link.device_id === device.id).map((link) => [link.employee_id, link]));
  const scans = new Map<string, Date>();
  const kinds = new Set<string>();
  records.scans.filter((scan) => scan.device_serial === device.device_serial).forEach((scan) => {
    const pin = devicePin(scan.biometric_user_id);
    const time = scan._max.punch_time;
    if (pin && time && !(scans.get(pin) && scans.get(pin)! > time)) scans.set(pin, time);
    kinds.add(scan.verify_type === 15 ? 'face' : 'fingerprint');
  });
  const siteType = device.work_locations?.clock_in_type;
  if (siteType === 'face' || siteType === 'fingerprint') kinds.add(siteType);

  const rows = records.employees.flatMap((employee) => {
    const active = !employee.deleted_at && ACTIVE.includes(employee.status ?? '');
    const sameBu = !device.branch_id || employee.branch_id === device.branch_id;
    const link = links.get(employee.id);
    const onDevice = Boolean(link && link.state !== 'removed');
    if (!onDevice && !(active && sameBu)) return [];
    const pin = employee.biometric_user_id?.trim() || null;
    const numeric = devicePin(pin);
    return [{
      id: employee.id,
      name: `${employee.last_name} ${employee.first_name}`.trim(),
      kh_name: employee.kh_name,
      code: employee.employee_code,
      department: employee.department,
      pin,
      active,
      other_bu: sameBu ? null : employee.branches?.name ?? null,
      status: enrollmentStatus(Boolean(pin), link, numeric ? scans.get(numeric) : undefined),
      error: link?.error_message ?? null,
    }];
  });
  return { rows, kinds: [...kinds] };
}

export async function enrollmentOverview(access: ModuleAccess, deviceId: string | undefined) {
  const records = await loadRecords(access);
  const built = records.devices.map((device) => ({ device, ...deviceRows(records, device) }));
  const selected = built.find((entry) => entry.device.id === deviceId) ?? built[0];
  return {
    devices: built.map(({ device, rows, kinds }) => ({
      id: device.id,
      name: device.device_name,
      serial: device.device_serial,
      bu: device.branches?.name ?? null,
      kinds,
      connection_status: connectionStatus(device, records.limit),
      ready: rows.filter((row) => row.active && row.status === 'ready').length,
      employees: rows.filter((row) => row.active).length,
    })),
    selected_id: selected?.device.id ?? null,
    rows: selected?.rows ?? [],
    without_pin: records.employees.filter((employee) => !employee.deleted_at && ACTIVE.includes(employee.status ?? '') && !employee.biometric_user_id?.trim()).length,
  };
}

async function usableDevice(deviceId: string, access: ModuleAccess) {
  const device = await ownDevice(deviceId, access);
  if (device.disabled_at) throw new ConflictError('This device is turned off. Turn it on first');
  return device;
}

/** Queues one add request per employee and remembers which request each is waiting for. */
export async function addToDevice(deviceId: string, employeeIds: string[], access: ModuleAccess, actor: Actor) {
  const device = await usableDevice(deviceId, access);
  const employees = await prisma.employees.findMany({
    where: {
      id: { in: employeeIds }, deleted_at: null, status: { in: ACTIVE },
      ...(device.branch_id ? { branch_id: device.branch_id } : {}),
    },
    select: { id: true, first_name: true, last_name: true, biometric_user_id: true },
  });
  if (!employees.length) throw new NotFoundError('No active employees were found for this device');
  const added = await prisma.$transaction(async (tx) => {
    // One writer per device, so a double click cannot queue the same request twice.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`enroll:${device.id}`}))`;
    const links = await tx.device_employees.findMany({ where: { device_id: device.id, employee_id: { in: employees.map((row) => row.id) } } });
    const busy = new Set(links.filter((link) => ['adding', 'added', 'removing'].includes(link.state)).map((link) => link.employee_id));
    const done: string[] = [];
    for (const employee of employees) {
      const pin = devicePin(employee.biometric_user_id);
      if (pin === null || busy.has(employee.id)) continue;
      const command = await tx.biometric_device_commands.create({
        data: { device_serial: device.device_serial, command: userInfoCommand(pin, employeeDeviceName(employee)), status: 'pending' },
      });
      const values = { pin, state: 'adding', command_id: command.id, error_message: null, updated_at: new Date() };
      await tx.device_employees.upsert({
        where: { device_id_employee_id: { device_id: device.id, employee_id: employee.id } },
        create: { device_id: device.id, employee_id: employee.id, ...values },
        update: values,
      });
      done.push(employee.id);
    }
    return done;
  }, { timeout: 30_000 });
  if (added.length) await logEnrollment(actor, device, `Asked to add ${added.length} employee(s)`, added);
  const noPin = employees.filter((employee) => devicePin(employee.biometric_user_id) === null).length;
  return { added: added.length, skipped_no_pin: noPin };
}

export async function removeFromDevice(deviceId: string, employeeIds: string[], access: ModuleAccess, actor: Actor) {
  const device = await usableDevice(deviceId, access);
  const employees = await prisma.employees.findMany({
    where: { id: { in: employeeIds }, ...(access.global ? {} : { branch_id: access.branchId }) },
    select: { id: true, biometric_user_id: true },
  });
  const removing = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`enroll:${device.id}`}))`;
    const links = await tx.device_employees.findMany({ where: { device_id: device.id, employee_id: { in: employees.map((row) => row.id) } } });
    const byEmployee = new Map(links.map((link) => [link.employee_id, link]));
    const done: string[] = [];
    for (const employee of employees) {
      const link = byEmployee.get(employee.id);
      // The PIN that was sent to the machine, which may differ from today's.
      const pin = devicePin(link?.pin ?? employee.biometric_user_id);
      if (pin === null || link?.state === 'removing') continue;
      const command = await tx.biometric_device_commands.create({
        data: { device_serial: device.device_serial, command: deleteUserCommand(pin), status: 'pending' },
      });
      const values = { pin, state: 'removing', command_id: command.id, error_message: null, updated_at: new Date() };
      await tx.device_employees.upsert({
        where: { device_id_employee_id: { device_id: device.id, employee_id: employee.id } },
        create: { device_id: device.id, employee_id: employee.id, ...values },
        update: values,
      });
      done.push(employee.id);
    }
    return done;
  }, { timeout: 30_000 });
  if (removing.length) await logEnrollment(actor, device, `Asked to remove ${removing.length} employee(s)`, removing);
  return { queued: removing.length };
}

/** Only possible while the machine has not collected the request. */
export async function cancelAdd(deviceId: string, employeeId: string, access: ModuleAccess, actor: Actor) {
  const device = await ownDevice(deviceId, access);
  const employee = await prisma.employees.findUnique({ where: { id: employeeId }, select: { branch_id: true } });
  if (!employee) throw new NotFoundError('Employee not found');
  assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
  const link = await prisma.device_employees.findUnique({ where: { device_id_employee_id: { device_id: device.id, employee_id: employeeId } } });
  if (link?.state !== 'adding' || link.command_id === null) throw new ValidationError('There is no add request to cancel');
  const cancelled = await prisma.biometric_device_commands.updateMany({
    where: { id: link.command_id, status: 'pending' }, data: { status: 'cancelled', completed_at: new Date() },
  });
  if (!cancelled.count) throw new ConflictError('The machine has already collected this request');
  await prisma.device_employees.delete({ where: { id: link.id } });
  await logEnrollment(actor, device, 'Cancelled an add request', [employeeId]);
  return { cancelled: true };
}

export async function assignPin(employeeId: string, access: ModuleAccess, actor: Actor) {
  const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null, status: { in: ACTIVE } }, select: { id: true, branch_id: true } });
  if (!employee) throw new NotFoundError('Employee not found');
  assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
  const { pins } = await assignMissingPins([employee.id]);
  await prisma.audit_logs.create({ data: {
    module: 'settings', action: 'updated', entity_type: 'employee', entity_id: employee.id,
    actor_name: actor.email || 'Unknown', actor_role: actor.role || 'Staff', branch_id: employee.branch_id,
    description: 'Assigned a Device User ID',
  } });
  return { pin: pins.get(employee.id) };
}

export async function recordExport(deviceId: string, count: number, access: ModuleAccess, actor: Actor) {
  const device = await ownDevice(deviceId, access);
  await logEnrollment(actor, device, `Exported ${count} employee row(s)`, []);
  return { logged: true };
}
