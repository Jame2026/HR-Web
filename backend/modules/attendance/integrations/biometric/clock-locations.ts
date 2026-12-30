/** Everything the Clock Locations page shows, limited to the BUs the caller may see. */
import { prisma } from '../../../../config/database.js';
import type { ModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { getCambodiaDateStr } from '../../../../utils/time.js';

export const DEFAULT_OFFLINE_MINUTES = 60;

export type LocationStatus = 'off' | 'online' | 'offline' | 'ready' | 'no_device' | 'unavailable';

export async function offlineMinutes() {
  const setting = await prisma.system_settings.findUnique({ where: { key: 'biometric_offline_threshold_minutes' }, select: { value: true } });
  return Number.parseInt(setting?.value ?? '', 10) || DEFAULT_OFFLINE_MINUTES;
}

export function locationStatus(
  location: { status: string | null; clock_in_type: string | null; latitude: number | null; longitude: number | null },
  lastSeen: (Date | null)[],
  limitMinutes: number,
  now = Date.now(),
): LocationStatus {
  if (location.status === 'disabled') return 'off';
  if (location.clock_in_type === 'phone') return location.latitude !== null && location.longitude !== null ? 'ready' : 'unavailable';
  if (!lastSeen.length) return location.clock_in_type ? 'no_device' : 'unavailable';
  const seen = lastSeen.filter((date): date is Date => date !== null).map((date) => date.getTime());
  // A device that never reported cannot be called online or offline.
  if (!seen.length) return 'unavailable';
  return now - Math.max(...seen) <= limitMinutes * 60_000 ? 'online' : 'offline';
}

export async function clockLocations(access: ModuleAccess) {
  const branchId = access.global ? null : access.branchId;
  const branchWhere = branchId ? { id: branchId } : {};
  const scoped = branchId ? { branch_id: branchId } : {};
  const today = new Date(`${getCambodiaDateStr()}T00:00:00.000Z`);
  const [branches, locations, devices, employees, punches, limit] = await Promise.all([
    prisma.branches.findMany({ where: { deleted_at: null, ...branchWhere }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.work_locations.findMany({
      where: { deleted_at: null, branches: { deleted_at: null }, ...scoped },
      select: { id: true, branch_id: true, name: true, clock_in_type: true, site_type: true, status: true, address: true, city: true, latitude: true, longitude: true, geofence_radius_m: true },
      orderBy: { name: 'asc' },
    }),
    prisma.biometric_devices.findMany({ where: { ...scoped, work_location_id: { not: null }, status: { not: 'inactive' } }, select: { work_location_id: true, last_sync_at: true } }),
    prisma.employees.findMany({
      where: { deleted_at: null, status: { in: ['active', 'onboarding', 'probation'] }, ...scoped },
      select: { id: true, first_name: true, last_name: true, branch_id: true, default_work_location_id: true, site: true },
    }),
    prisma.attendance_records.groupBy({
      by: ['work_location_id'],
      where: { date: today, deleted_at: null, clock_in: { not: null }, ...(branchId ? { employees: { branch_id: branchId } } : {}) },
      _count: { _all: true },
    }),
    offlineMinutes(),
  ]);
  const clockIns = new Map(punches.map((row) => [row.work_location_id, row._count._all]));
  return {
    offlineMinutes: limit,
    branches: branches.map((branch) => ({ ...branch, employees: employees.filter((employee) => employee.branch_id === branch.id).length })),
    locations: locations.map((location) => {
      const own = devices.filter((device) => device.work_location_id === location.id);
      const seen = own.map((device) => device.last_sync_at);
      const lastSeen = seen.filter((date): date is Date => date !== null).sort((a, b) => b.getTime() - a.getTime())[0];
      // Same matching as before: the default location, or the older free-text site name in the same BU.
      const users = employees.filter((employee) => employee.default_work_location_id === location.id
        || (!employee.default_work_location_id && employee.branch_id === location.branch_id && employee.site?.toLowerCase() === location.name.toLowerCase()));
      return {
        ...location,
        devices: own.length,
        last_seen: lastSeen?.toISOString() ?? null,
        status_label: locationStatus(location, seen, limit),
        employees: users.map((employee) => ({ id: employee.id, name: `${employee.last_name} ${employee.first_name}`.trim() })),
        clock_ins_today: clockIns.get(location.id) ?? 0,
      };
    }),
  };
}
