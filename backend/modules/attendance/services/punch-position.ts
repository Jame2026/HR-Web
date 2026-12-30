/**
 * The server's own check that a phone punch is made at the employee's clock location. It uses the same
 * site the check-in screen measures against, so the browser's result cannot be skipped.
 */
import { prisma } from '../../../config/database.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { siteSchedule } from './web-attendance-rules.js';
import { loadMissionDays } from './attendance-mission-days.js';

const EARTH_RADIUS_M = 6_371_000;
const DEFAULT_RADIUS_M = 100;

const placeSelect = {
  name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true,
  break_start_time: true, break_end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_four_punch_enabled: true,
} as const;

export function metresBetween(latitude: number, longitude: number, siteLatitude: number, siteLongitude: number) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const a = Math.sin(radians(siteLatitude - latitude) / 2) ** 2
    + Math.cos(radians(latitude)) * Math.cos(radians(siteLatitude)) * Math.sin(radians(siteLongitude - longitude) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** Approved missions and open working-outside sessions are meant to be away from the office. */
async function isAwayOnWork(employeeId: string, today: string) {
  const [missions, outside] = await Promise.all([
    loadMissionDays({ employeeIds: [employeeId], from: today, to: today }),
    prisma.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true } }),
  ]);
  return missions.length > 0 || Boolean(outside);
}

export async function assertPunchPosition(employeeId: string, position: { latitude?: number; longitude?: number; closeOutsideSession?: boolean }) {
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null },
    select: { branches: { select: placeSelect }, work_locations: { select: { ...placeSelect, status: true, deleted_at: true } } },
  });
  if (!employee || position.closeOutsideSession || await isAwayOnWork(employeeId, getCambodiaDateStr())) return;
  const location = employee.work_locations?.deleted_at ? null : employee.work_locations;
  if (location?.status === 'disabled') throw new ForbiddenError(`${location.name} is turned off. Ask HR for another clock location.`);

  const site = siteSchedule(employee.branches, location);
  if (site?.latitude == null || site.longitude == null) return;
  if (position.latitude === undefined || position.longitude === undefined) throw new ValidationError('Your location is needed to clock in here.');
  const distance = Math.round(metresBetween(position.latitude, position.longitude, Number(site.latitude), Number(site.longitude)));
  const radius = site.geofence_radius_m || DEFAULT_RADIUS_M;
  if (distance > radius) throw new ForbiddenError(`You are ${distance} m from ${site.name}. Clock in within ${radius} m.`);
}
