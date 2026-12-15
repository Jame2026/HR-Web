import { BlockList, isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import { createRateLimiter } from '../../../middleware/rate-limit.middleware.js';
import { logger } from '../../../config/logger.js';
import { biometricRepository } from '../repositories/biometric.repository.js';

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function querySerial(req: Request): string | null {
  const raw = req.query.SN ?? req.query.sn;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return null;
  const serial = value.trim();
  return serial && serial.length <= 160 ? serial : null;
}

function normalizeAddress(value: string): string {
  const address = value.trim();
  return address.startsWith('::ffff:') ? address.slice(7) : address;
}

/**
 * Immediate peer address by default. Behind one trusted reverse proxy (nginx), set
 * ICLOCK_TRUST_PROXY=true to use the right-most X-Forwarded-For entry: the address that
 * the proxy appended, which a client-supplied header cannot spoof.
 */
function clientAddress(req: Request): string {
  const socket = normalizeAddress(req.socket.remoteAddress || '');
  if (process.env.ICLOCK_TRUST_PROXY !== 'true') return socket;
  const header = req.headers['x-forwarded-for'];
  const raw = Array.isArray(header) ? header.join(',') : header || '';
  const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
  return parts.length ? normalizeAddress(parts[parts.length - 1]) : socket;
}

let allowedAddresses: BlockList | null | undefined;

/** ICLOCK_ALLOWED_IPS: comma-separated IPs or CIDRs. Unset = allow any source IP. */
function getAllowedAddresses(): BlockList | null {
  if (allowedAddresses !== undefined) return allowedAddresses;
  const entries = (process.env.ICLOCK_ALLOWED_IPS || '').split(',').map((entry) => entry.trim()).filter(Boolean);
  if (!entries.length) {
    allowedAddresses = null;
    return allowedAddresses;
  }
  const list = new BlockList();
  for (const entry of entries) {
    const [address, prefix] = entry.split('/');
    const version = isIP(address);
    if (version !== 4 && version !== 6) continue;
    const family = version === 6 ? 'ipv6' : 'ipv4';
    try {
      if (prefix === undefined) list.addAddress(address, family);
      else list.addSubnet(address, Number(prefix), family);
    } catch (error) {
      logger.warn(`[ZKTeco ADMS] Ignoring invalid ICLOCK_ALLOWED_IPS entry "${entry}": ${(error as Error).message}`);
    }
  }
  allowedAddresses = list;
  return allowedAddresses;
}

function isAllowedSource(address: string): boolean {
  const list = getAllowedAddresses();
  if (!list) return true;
  const version = isIP(address);
  if (version !== 4 && version !== 6) return false;
  return list.check(address, version === 6 ? 'ipv6' : 'ipv4');
}

function isInactive(deviceStatus: string | null | undefined): boolean {
  const status = (deviceStatus || '').toLowerCase();
  return status === 'inactive' || status === 'disabled';
}

function matchesDeviceIp(deviceIp: string | null | undefined, address: string): boolean {
  if (process.env.ICLOCK_ENFORCE_DEVICE_IP !== 'true' || !deviceIp) return true;
  return normalizeAddress(deviceIp) === address;
}

function rejectDevice(res: Response, status: number, message: string) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  return res.status(status).send(`${message}\r\n`);
}

/** Device-specific buckets so terminals behind one NAT do not exhaust a shared IP bucket. */
export const iclockDeviceLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: positiveInt(process.env.ICLOCK_RATE_LIMIT_PER_MINUTE, 120),
  message: 'Too many biometric device requests. Please wait before retrying.',
  keyGenerator: (req) => `iclock:${querySerial(req) || clientAddress(req) || 'unknown'}`,
});

/** Coarse per-source flood guard; bounded even if a client rotates serial numbers. */
export const iclockIpLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: positiveInt(process.env.ICLOCK_IP_RATE_LIMIT_PER_MINUTE, 1200),
  message: 'Too many biometric device requests from this network.',
  keyGenerator: (req) => `iclock-ip:${clientAddress(req) || 'unknown'}`,
});

/**
 * ZKTeco ADMS terminals authenticate with ?SN=<serial>, not a JWT. Only a registered,
 * active device may ingest punches; ICLOCK_ALLOWED_IPS additionally restricts sources.
 */
export async function verifyBiometricDevice(req: Request, res: Response, next: NextFunction) {
  try {
    const serial = querySerial(req);
    if (!serial) return rejectDevice(res, 400, 'Missing device serial');
    const address = clientAddress(req);
    if (!isAllowedSource(address)) {
      logger.warn(`[ZKTeco ADMS] Rejected device source ${address} for SN ${serial}`);
      return rejectDevice(res, 403, 'Device source not allowed');
    }
    const device = await biometricRepository.findDeviceBySerial(serial);
    if (!device || isInactive(device.status) || !matchesDeviceIp(device.device_ip, address)) {
      logger.warn(`[ZKTeco ADMS] Rejected unregistered or disabled device SN ${serial} from ${address}`);
      return rejectDevice(res, 403, 'Unknown device');
    }
    res.locals.biometricDeviceSerial = device.device_serial;
    return next();
  } catch (error) {
    return next(error);
  }
}