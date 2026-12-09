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

export async function closeOutsideSession(tx: Prisma.TransactionClient, { employeeId, ctx, input, outside, activeOutside, now }: Args) {
  if (outside || !input.closeOutsideSession) throw new ConflictError('You are working outside. End your outside session before using office attendance.');

  const site = ctx.site;
  if (!site || site.latitude == null || site.longitude == null || !Number.isFinite(site.latitude) || !Number.isFinite(site.longitude))
    throw new ValidationError('A configured office geofence is required to finish outside work at the office.');

  const { latitude, longitude, accuracy, timestamp } = input;
  const radius = site.geofence_radius_m > 0 ? site.geofence_radius_m : 100;
  if (latitude == null || longitude == null || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
      accuracy == null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > radius ||
      timestamp == null || !Number.isFinite(timestamp) || now.getTime() - timestamp > 60000 || timestamp > now.getTime() + 5000)
    throw new ValidationError('GEOREQ: A fresh, accurate GPS fix is required for office checkout.');

  const rad = (value: number) => value * Math.PI / 180;
  const a = Math.sin(rad(latitude - site.latitude) / 2) ** 2 + Math.cos(rad(latitude)) * Math.cos(rad(site.latitude)) * Math.sin(rad(longitude - site.longitude) / 2) ** 2;
  const distance = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  if (distance > radius) throw new ValidationError('GEOOUT: You must be within the office geofence to check out at the office.');

  // A session that began yesterday cannot be closed by today's office checkout: its hours belong to that day.
  if (!activeOutside.work_checked_in_at || zonedParts(activeOutside.work_checked_in_at, ctx.settings.timezone).ymd !== ctx.date)
    throw new ValidationError('This outside session began on another day. End it from Working Outside and ask HR to reconcile attendance.');

  const closed = await tx.working_outside.updateMany({
    where: { id: activeOutside.id, employee_id: employeeId, deleted_at: null, work_status: 'checked_in' },
    data: { work_status: 'checked_out', status: 'done', work_checked_out_at: now, updated_at: now,
      work_check_out_lat: latitude, work_check_out_lng: longitude, work_check_out_accuracy_m: accuracy,
      work_check_out_address: site.name },
  });
  if (closed.count !== 1) throw new ConflictError('Your outside session changed. Refresh attendance and retry.');
}
