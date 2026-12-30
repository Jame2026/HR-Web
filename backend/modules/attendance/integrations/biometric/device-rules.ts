/** Server-side rules for adding and editing a terminal. */
import { isIP } from 'node:net';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError, ValidationError } from '../../../../utils/http-error.js';

export interface DeviceValues {
  branch_id?: string | null;
  work_location_id?: string | null;
  device_name?: string;
  device_serial?: string;
  device_ip?: string | null;
}

type Existing = DeviceValues & { id: string; device_name: string; device_serial: string };

/** This server must never be pointed at itself or at a cloud metadata address. */
export function isAllowedDeviceIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return !/^(0\.|127\.|169\.254\.)/.test(ip) && ip !== '255.255.255.255';
  return version === 6 && !/^(::1?$|::ffff:|fe80:|fd00:ec2:)/i.test(ip);
}

async function assertSerial(tx: Prisma.TransactionClient, serial: string, existing?: Existing) {
  if (serial === existing?.device_serial) return;
  if (!/^[A-Za-z0-9-]+$/.test(serial)) throw new ValidationError('Serial may only contain letters, numbers and dashes');
  if (existing && await tx.biometric_raw_logs.count({ where: { device_serial: existing.device_serial } })) {
    throw new ConflictError('The serial cannot change after the machine has sent punches. Use Device Migration');
  }
  const others = await tx.biometric_devices.findMany({ where: existing ? { id: { not: existing.id } } : {}, select: { device_serial: true } });
  if (others.some((device) => device.device_serial.toLowerCase() === serial.toLowerCase())) {
    throw new ConflictError('This serial is already registered');
  }
}

async function assertName(tx: Prisma.TransactionClient, name: string, branchId: string | null, existing?: Existing) {
  if (name === existing?.device_name && branchId === existing.branch_id) return;
  const others = await tx.biometric_devices.findMany({
    where: { branch_id: branchId, ...(existing ? { id: { not: existing.id } } : {}) }, select: { device_name: true },
  });
  if (others.some((device) => device.device_name.trim().toLowerCase() === name.toLowerCase())) {
    throw new ConflictError('This device name is already used in this business unit');
  }
}

async function assertDeviceValues(tx: Prisma.TransactionClient, data: DeviceValues, existing?: Existing) {
  const merged = { ...existing, ...data };
  const branchId = merged.branch_id ?? null;
  if (!existing && !branchId) throw new ValidationError('Select a business unit');
  if (merged.work_location_id && merged.work_location_id !== existing?.work_location_id) {
    const site = await tx.work_locations.findFirst({ where: { id: merged.work_location_id, branch_id: branchId ?? undefined, deleted_at: null }, select: { id: true } });
    if (!site) throw new ValidationError('This site does not belong to the business unit');
  }
  if (data.device_ip && data.device_ip !== existing?.device_ip && !isAllowedDeviceIp(data.device_ip)) {
    throw new ValidationError('Enter a valid device IP address');
  }
  await assertSerial(tx, merged.device_serial!, existing);
  await assertName(tx, merged.device_name!.trim(), branchId, existing);
}

/** Checks and writes under one lock, so two quick saves cannot create two devices. */
export function writeDevice<T>(data: DeviceValues, existing: Existing | undefined, write: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('biometric_device_write'))`;
    await assertDeviceValues(tx, data, existing);
    return write(tx);
  });
}

/** What the Connect Device form needs from the server. */
export async function deviceFormOptions(branchId: string | null) {
  const rows = await prisma.biometric_devices.findMany({
    where: { device_model: { not: null }, ...(branchId ? { branch_id: branchId } : {}) },
    select: { device_model: true }, distinct: ['device_model'], orderBy: { device_model: 'asc' },
  });
  return {
    host: process.env.ICLOCK_PUBLIC_HOST?.trim() || 'hrsystem.opssolution.tech',
    port: Number(process.env.ICLOCK_PUBLIC_PORT) || 443,
    models: rows.map((row) => row.device_model!.trim()).filter(Boolean),
  };
}
