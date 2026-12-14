import type { Prisma } from '@prisma/client';
import { zonedParts, type DayContext } from './web-attendance-rules.js';
import { ConflictError, ValidationError } from '../../../utils/http-error.js';
import type { OutsideCheckOutInput } from '../validators/attendance.validator.js';

interface Args {
  employeeId: string;
  ctx: DayContext;
  input: { latitude?: number; longitude?: number; accuracy?: number; timestamp?: number; closeOutsideSession?: boolean };
  outside?: OutsideCheckOutInput;
  activeOutside: { id: string; work_checked_in_at: Date | null };
  now: Date;
}

const MAX_FIX_AGE_MS = 300_000;
const MAX_CLOCK_SKEW_MS = 5_000;
const EARTH_RADIUS_M = 6_371_000;
const DEFAULT_GEOFENCE_RADIUS_M = 100;

function hasFreshOfficePosition(
  input: { latitude?: number; longitude?: number; accuracy?: number; timestamp?: number },
  now: Date,
): input is { latitude: number; longitude: number; accuracy?: number; timestamp: number } {
  const { latitude, longitude, accuracy, timestamp } = input;
  const validCoordinates =
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180;
  const validAccuracy = accuracy == null || (Number.isFinite(accuracy) && accuracy >= 0);
  const freshTimestamp =
    timestamp != null &&
    Number.isFinite(timestamp) &&
    now.getTime() - timestamp <= MAX_FIX_AGE_MS &&
    timestamp <= now.getTime() + MAX_CLOCK_SKEW_MS;
  return validCoordinates && validAccuracy && freshTimestamp;
}

function distanceBetweenMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const a =
    Math.sin(rad(lat1 - lat2) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng1 - lng2) / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hasConfiguredSite(
  site: DayContext['site'],
): site is NonNullable<DayContext['site']> & { latitude: number; longitude: number } {
  return Number.isFinite(site?.latitude) && Number.isFinite(site?.longitude);
}

export async function closeOutsideSession(tx: Prisma.TransactionClient, { employeeId, ctx, input, outside, activeOutside, now }: Args) {
  if (outside || !input.closeOutsideSession) {
    throw new ConflictError('You are working outside. End your outside session before using office attendance.');
  }

  const site = ctx.site;
  if (!hasConfiguredSite(site)) {
    throw new ValidationError('A configured office geofence is required to finish outside work at the office.');
  }

  const radius = site.geofence_radius_m > 0 ? site.geofence_radius_m : DEFAULT_GEOFENCE_RADIUS_M;
  if (!hasFreshOfficePosition(input, now)) {
    throw new ValidationError('GEOREQ: A fresh, accurate GPS fix is required for office checkout.');
  }

  const distance = distanceBetweenMeters(input.latitude, input.longitude, site.latitude, site.longitude);
  if (distance > radius) {
    throw new ValidationError('GEOOUT: You must be within the office geofence to check out at the office.');
  }

  const startedToday =
    activeOutside.work_checked_in_at != null &&
    zonedParts(activeOutside.work_checked_in_at, ctx.settings.timezone).ymd === ctx.date;
  if (!startedToday) {
    throw new ValidationError('This outside session began on another day. End it from Working Outside and ask HR to reconcile attendance.');
  }

  const closed = await tx.working_outside.updateMany({
    where: { id: activeOutside.id, employee_id: employeeId, deleted_at: null, work_status: 'checked_in' },
    data: {
      work_status: 'checked_out',
      status: 'done',
      work_checked_out_at: now,
      updated_at: now,
      work_check_out_lat: input.latitude,
      work_check_out_lng: input.longitude,
      work_check_out_accuracy_m: input.accuracy ?? null,
      work_check_out_address: site.name,
    },
  });
  if (closed.count !== 1) {
    throw new ConflictError('Your outside session changed. Refresh attendance and retry.');
  }
}
