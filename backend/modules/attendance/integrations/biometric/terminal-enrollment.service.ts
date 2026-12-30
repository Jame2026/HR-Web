/** Device User IDs (PINs) and the per-employee commands sent to a terminal. */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { assertRecordAccess, type ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { devicePin, employeeDeviceName, enrollFingerprintCommand, nextPins, userInfoCommand } from './terminal-commands.js';

const ACTIVE_STATUSES = ['active', 'onboarding', 'probation'];

/** A device outside the caller's BU is refused. */
export async function ownDevice(id: string, access: ModuleAccess) {
  const device = await prisma.biometric_devices.findUnique({ where: { id } });
  if (!device) throw new NotFoundError('Terminal not found');
  assertRecordAccess(access, { branchId: device.branch_id }, { allowOwn: false });
  return device;
}

/** One PIN writer at a time, so two requests cannot pick the same number. */
const lockPins = (tx: Prisma.TransactionClient) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('biometric_pin'))`;

/** Every PIN in use, company-wide and including former employees, whose old punches still carry it. */
async function usedPins(tx: Prisma.TransactionClient, exceptEmployeeId?: string) {
  const rows = await tx.employees.findMany({
    where: { biometric_user_id: { not: null }, ...(exceptEmployeeId ? { id: { not: exceptEmployeeId } } : {}) },
    select: { biometric_user_id: true },
  });
  return rows.map((row) => row.biometric_user_id);
}

/**
 * Gives a new PIN to each listed employee who has none and returns every employee's PIN.
 * An existing value is never replaced, because earlier punches were recorded under it.
 */
export async function assignMissingPins(employeeIds: string[]) {
  return prisma.$transaction(async (tx) => {
    await lockPins(tx);
    // Read under the lock: another request may have just assigned one.
    const employees = await tx.employees.findMany({
      where: { id: { in: employeeIds } }, select: { id: true, biometric_user_id: true }, orderBy: { created_at: 'asc' },
    });
    const missing = employees.filter((employee) => !employee.biometric_user_id?.trim());
    const fresh = missing.length ? nextPins(await usedPins(tx), missing.length) : [];
    const pins = new Map(employees.map((employee) => [employee.id, employee.biometric_user_id ?? '']));
    for (const [index, employee] of missing.entries()) {
      await tx.employees.update({ where: { id: employee.id }, data: { biometric_user_id: fresh[index] } });
      pins.set(employee.id, fresh[index]);
    }
    return { pins, assigned: missing.length };
  }, { timeout: 30_000 });
}

/** "007" and "7" are the same PIN on a terminal. */
export async function setEmployeePin(id: string, pin: string | null, access: ModuleAccess) {
  const employee = await prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
  if (!employee) throw new NotFoundError('Employee not found');
  assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
  return prisma.$transaction(async (tx) => {
    await lockPins(tx);
    const wanted = devicePin(pin);
    if (wanted !== null && (await usedPins(tx, id)).some((used) => devicePin(used) === wanted)) {
      throw new ConflictError('Another employee already has this Device User ID');
    }
    return tx.employees.update({ where: { id }, data: { biometric_user_id: pin } });
  });
}

export async function autoAssignPins(access: ModuleAccess) {
  const employees = await prisma.employees.findMany({
    where: {
      deleted_at: null, status: { in: ACTIVE_STATUSES },
      OR: [{ biometric_user_id: null }, { biometric_user_id: '' }],
      ...(access.global ? {} : { branch_id: access.branchId }),
    },
    select: { id: true },
  });
  return { assigned: (await assignMissingPins(employees.map((employee) => employee.id))).assigned };
}

export async function enrollFingerprint(deviceId: string, employeeId: string, fingerId: number, access: ModuleAccess) {
  const device = await ownDevice(deviceId, access);
  if (device.disabled_at) throw new ConflictError('This device is turned off. Turn it on first');
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null, status: { in: ACTIVE_STATUSES } },
    select: { id: true, branch_id: true, first_name: true, last_name: true },
  });
  if (!employee) throw new NotFoundError('Employee not found');
  assertRecordAccess(access, { branchId: employee.branch_id }, { allowOwn: false });
  // Punches are only matched inside the device's BU.
  if (device.branch_id && employee.branch_id !== device.branch_id) {
    throw new ValidationError('This employee belongs to a different business unit than the device');
  }
  const pin = devicePin((await assignMissingPins([employee.id])).pins.get(employee.id));
  if (pin === null) throw new ValidationError('This employee has a Device User ID that is not a number');
  await prisma.biometric_device_commands.createMany({
    data: [userInfoCommand(pin, employeeDeviceName(employee)), enrollFingerprintCommand(pin, fingerId)]
      .map((command) => ({ device_serial: device.device_serial, command, status: 'pending' })),
  });
  return { pin };
}
