/** Prisma TIME (Date at 1970-01-01 UTC) or string → "HH:MM", or null. */
export function hhmm(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(11, 16);
  return value.includes('T') ? value.split('T')[1].slice(0, 5) : value.slice(0, 5);
}

/** The employee's site (default work location) or branch, as the check-in screen uses it. */
export interface SiteSchedule {
  name: string; latitude: number | null; longitude: number | null; geofence_radius_m: number;
  work_start_time: string; work_end_time: string; break_start_time: string; break_end_time: string;
  late_grace_minutes: number; early_leave_grace_minutes: number; is_four_punch_enabled: boolean;

  hours_configured?: boolean;
}
type PlaceRow = {
  name?: string | null; latitude?: unknown; longitude?: unknown; geofence_radius_m?: number | null;
  work_start_time?: Date | string | null; work_end_time?: Date | string | null; break_start_time?: Date | string | null; break_end_time?: Date | string | null;
  late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null; is_four_punch_enabled?: boolean | null;
};
const num = (v: unknown) => (v == null ? null : Number(v));
export function siteSchedule(branch: PlaceRow | null, site: PlaceRow | null): SiteSchedule | null {
  if (site) {
    return {
      name: `${site.name} (${branch?.name || 'Site'})`,
      latitude: num(site.latitude) ?? num(branch?.latitude), longitude: num(site.longitude) ?? num(branch?.longitude),
      geofence_radius_m: site.geofence_radius_m || 100,
      work_start_time: hhmm(site.work_start_time) || '07:30', work_end_time: hhmm(site.work_end_time) || '17:00',
      break_start_time: hhmm(site.break_start_time) || '11:30', break_end_time: hhmm(site.break_end_time) || '13:00',
      late_grace_minutes: site.late_grace_minutes ?? branch?.late_grace_minutes ?? 15,
      early_leave_grace_minutes: site.early_leave_grace_minutes ?? branch?.early_leave_grace_minutes ?? 15,
      is_four_punch_enabled: site.is_four_punch_enabled ?? false,
      hours_configured: Boolean(hhmm(site.work_start_time) && hhmm(site.work_end_time)),
    };
  }
  if (!branch) return null;
  return {
    name: branch.name || 'Main Branch', latitude: num(branch.latitude), longitude: num(branch.longitude),
    geofence_radius_m: branch.geofence_radius_m || 100,
    work_start_time: hhmm(branch.work_start_time) || '08:00', work_end_time: hhmm(branch.work_end_time) || '17:00',
    break_start_time: hhmm(branch.break_start_time) || '12:00', break_end_time: hhmm(branch.break_end_time) || '13:00',
    late_grace_minutes: branch.late_grace_minutes ?? 15, early_leave_grace_minutes: branch.early_leave_grace_minutes ?? 15,
    is_four_punch_enabled: branch.is_four_punch_enabled ?? false,
    hours_configured: Boolean(hhmm(branch.work_start_time) && hhmm(branch.work_end_time)),
  };
}

