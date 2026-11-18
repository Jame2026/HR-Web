import { prisma } from '../../../config/database.js';
import { logger } from '../../../config/logger.js';
import { hoursWorked, toMin, zonedParts, DEFAULT_TIMEZONE } from './web-attendance-rules.js';

function formatTime12(timeStr: string): string {
    const [hStr = '00', mStr = '00'] = timeStr.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    const hour12 = h % 12 || 12;
    const ampm = h < 12 ? 'AM' : 'PM';
    return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function pad2(n: number) { return String(n).padStart(2, '0'); }

/**
 * Haversine distance in meters between two lat/lon points.
 * Used to determine whether the employee is still inside the company geofence.
 */
function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6_371_000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class AutoCheckoutService {
    async run(now = new Date()): Promise<{ checkedOutCount: number; processedRecords: number; skippedInsideGeofence: number }> {
        // 1. Resolve system timezone
        const tzSetting = await prisma.system_settings.findUnique({ where: { key: 'timezone' }, select: { value: true } });
        const timezone = tzSetting?.value || DEFAULT_TIMEZONE;
        const clock = zonedParts(now, timezone);
        const todayYmd = clock.ymd;
        const currentMinutes = clock.minutesOfDay;

        const todayStart = new Date(`${todayYmd}T00:00:00.000Z`);
        const todayEnd   = new Date(`${todayYmd}T23:59:59.999Z`);

        // 2. Find open attendance records for today (clock_in exists, clock_out is null)
        const openRecords = await prisma.attendance_records.findMany({
            where: {
                date: { gte: todayStart, lte: todayEnd },
                clock_in: { not: null },
                clock_out: null,
                deleted_at: null,
            },
            select: {
                id: true,
                employee_id: true,
                clock_in: true,
                clock_in_latitude: true,
                clock_in_longitude: true,
                notes: true,
                clock_in_branch_id: true,
                work_location_id: true,
                employees: {
                    select: {
                        id: true,
                        branch_id: true,
                        default_work_location_id: true,
                        first_name: true,
                        last_name: true,
                    },
                },
            },
        });

        if (openRecords.length === 0) {
            return { checkedOutCount: 0, processedRecords: 0, skippedInsideGeofence: 0 };
        }

        // 3. Load branches, work locations, shifts, settings, and overtime records
        const empIds = openRecords.map((r) => r.employee_id);
        const [branches, workLocations, shiftAssignments, settings, overtimeRecords] = await Promise.all([
            prisma.branches.findMany({
                select: {
                    id: true,
                    name: true,
                    latitude: true,
                    longitude: true,
                    geofence_radius_m: true,
                    work_end_time: true,
                    break_start_time: true,
                    break_end_time: true,
                },
            }),
            prisma.work_locations.findMany({
                where: { deleted_at: null },
                select: {
                    id: true,
                    name: true,
                    latitude: true,
                    longitude: true,
                    geofence_radius_m: true,
                    work_end_time: true,
                    break_start_time: true,
                    break_end_time: true,
                },
            }),
            prisma.shift_assignments.findMany({
                where: {
                    employee_id: { in: empIds },
                    status: 'scheduled',
                    deleted_at: null,
                    shifts: {
                        shift_date: { gte: todayStart, lte: todayEnd },
                        deleted_at: null,
                    },
                },
                select: {
                    employee_id: true,
                    shifts: { select: { id: true, is_overnight: true, start_time: true, end_time: true } },
                },
            }),
            prisma.system_settings.findMany({
                where: {
                    OR: [
                        { key: { startsWith: 'bu_auto_checkout_' } },
                        { key: { startsWith: 'site_auto_checkout_' } },
                        { key: { in: ['work_end_time', 'break_start_time', 'break_end_time', 'auto_checkout_time', 'auto_checkout_enabled'] } },
                    ],
                },
                select: { key: true, value: true },
            }),
            // Load approved overtime records (skip employees still legitimately working)
            prisma.overtime_records.findMany({
                where: {
                    employee_id: { in: empIds },
                    from_date: { lte: todayEnd },
                    to_date: { gte: todayStart },
                    status: 'approved',
                    deleted_at: null,
                },
                select: { employee_id: true, time_out: true },
            }),
        ]);

        const branchById = new Map(branches.map((b) => [b.id, b]));
        const locationById = new Map(workLocations.map((l) => [l.id, l]));
        const settingsMap = new Map(settings.map((s) => [s.key, s.value]));
        const shiftByEmployee = new Map(shiftAssignments.map((a) => [a.employee_id, a.shifts]));

        // Map approved overtime end times by employee
        const overtimeByEmployee = new Map<string, number>();
        for (const ot of overtimeRecords) {
            const otMin = ot.time_out.getUTCHours() * 60 + ot.time_out.getUTCMinutes();
            const existing = overtimeByEmployee.get(ot.employee_id);
            if (!existing || otMin > existing) overtimeByEmployee.set(ot.employee_id, otMin);
        }

        let checkedOutCount = 0;
        let skippedInsideGeofence = 0;

        for (const record of openRecords) {
            try {
                const emp = record.employees;
                const empName = emp ? `${emp.first_name || ''} ${emp.last_name || ''}`.trim() : record.employee_id;
                const branchId = record.clock_in_branch_id || emp?.branch_id || undefined;
                const locationId = record.work_location_id || emp?.default_work_location_id || undefined;
                const branch = branchId ? branchById.get(branchId) : undefined;
                const location = locationId ? locationById.get(locationId) : undefined;

                // Guard: overnight shift → always skip
                const assignedShift = shiftByEmployee.get(record.employee_id);
                if (assignedShift?.is_overnight) continue;

                // Guard: approved overtime still active → skip
                const overtimeEndMin = overtimeByEmployee.get(record.employee_id);
                if (overtimeEndMin !== undefined && currentMinutes < overtimeEndMin) {
                    logger.info(`[Auto-Checkout] Skipped ${empName} — approved overtime until ${pad2(Math.floor(overtimeEndMin / 60))}:${pad2(overtimeEndMin % 60)}`);
                    continue;
                }

                // Guard: auto-checkout disabled for branch/location
                let isEnabled = true;
                if (branchId && settingsMap.has(`bu_auto_checkout_enabled_${branchId}`)) {
                    isEnabled = settingsMap.get(`bu_auto_checkout_enabled_${branchId}`) !== 'false';
                } else if (locationId && settingsMap.has(`site_auto_checkout_enabled_${locationId}`)) {
                    isEnabled = settingsMap.get(`site_auto_checkout_enabled_${locationId}`) !== 'false';
                } else if (settingsMap.has('auto_checkout_enabled')) {
                    isEnabled = settingsMap.get('auto_checkout_enabled') !== 'false';
                }
                if (!isEnabled) continue;

                // Resolve cutoff time
                let cutoffTimeStr = '18:00';
                if (branchId && settingsMap.get(`bu_auto_checkout_time_${branchId}`)) {
                    cutoffTimeStr = settingsMap.get(`bu_auto_checkout_time_${branchId}`)!;
                } else if (locationId && settingsMap.get(`site_auto_checkout_time_${locationId}`)) {
                    cutoffTimeStr = settingsMap.get(`site_auto_checkout_time_${locationId}`)!;
                } else if (settingsMap.get('auto_checkout_time')) {
                    cutoffTimeStr = settingsMap.get('auto_checkout_time')!;
                } else if (branch?.work_end_time) {
                    const we = branch.work_end_time.toISOString().slice(11, 16);
                    const cut = toMin(we) + 60;
                    cutoffTimeStr = `${pad2(Math.floor(cut / 60) % 24)}:${pad2(cut % 60)}`;
                }

                const [coH = 18, coM = 0] = cutoffTimeStr.split(':').map(Number);
                const cutoffMinutes = coH * 60 + coM;

                // Not yet at cutoff → skip
                if (currentMinutes < cutoffMinutes) continue;

                // Guard: clock-in must be before cutoff
                if (!record.clock_in) continue;
                const ciH = record.clock_in.getUTCHours();
                const ciM = record.clock_in.getUTCMinutes();
                const ciS = record.clock_in.getUTCSeconds();
                const clockInSec = ciH * 3600 + ciM * 60 + ciS;
                const clockOutSec = coH * 3600 + coM * 60;
                if (clockOutSec <= clockInSec) continue;

                // ── Guard A (Geofence): Skip if employee is still inside the company ──
                //
                // We use clock_in_latitude/longitude as the last known GPS position.
                // These are captured by the mobile app when the employee taps check-in.
                // If the employee clocked in from inside the geofence, we treat them as
                // still on-site and do NOT auto check them out — they can leave and
                // check out manually, or the next GPS clock-in ping will update their position.
                //
                // If no GPS coordinates were captured (e.g. web clock-in), this guard is
                // skipped and auto-checkout proceeds normally.
                const empLat = record.clock_in_latitude;
                const empLon = record.clock_in_longitude;

                const geofenceLat = branch?.latitude != null ? Number(branch.latitude) : (location?.latitude ?? null);
                const geofenceLon = branch?.longitude != null ? Number(branch.longitude) : (location?.longitude ?? null);
                const geofenceRadius = branch?.geofence_radius_m ?? location?.geofence_radius_m ?? 100;

                if (empLat != null && empLon != null && geofenceLat != null && geofenceLon != null) {
                    const dist = distanceMeters(empLat, empLon, geofenceLat, geofenceLon);
                    if (dist <= geofenceRadius) {
                        logger.info(
                            `[Auto-Checkout] Skipped ${empName} — GPS shows inside geofence (${Math.round(dist)} m ≤ ${geofenceRadius} m from ${branch?.name || location?.name || 'site'})`
                        );
                        skippedInsideGeofence++;
                        continue;
                    }
                }

                // ── Auto checkout ────────────────────────────────────────────────────
                const breakStart =
                    branch?.break_start_time?.toISOString().slice(11, 16) ||
                    location?.break_start_time?.toISOString().slice(11, 16) ||
                    settingsMap.get('break_start_time') ||
                    '12:00';
                const breakEnd =
                    branch?.break_end_time?.toISOString().slice(11, 16) ||
                    location?.break_end_time?.toISOString().slice(11, 16) ||
                    settingsMap.get('break_end_time') ||
                    '13:00';

                const hours = hoursWorked(clockInSec, clockOutSec, breakStart, breakEnd);
                const timeFormatted = `${pad2(coH)}:${pad2(coM)}:00`;
                const time12 = formatTime12(cutoffTimeStr);

                const autoNote = record.notes
                    ? `${record.notes}\nAuto checkout at ${time12} (system)`
                    : `Auto checkout at ${time12} (system)`;

                await prisma.attendance_records.update({
                    where: { id: record.id },
                    data: {
                        clock_out: new Date(`1970-01-01T${timeFormatted}Z`),
                        hours_worked: hours,
                        notes: autoNote,
                    },
                });

                checkedOutCount++;
                logger.info(`[Auto-Checkout] Checked out ${empName} (Record ${record.id}) at ${time12} (${hours} hrs)`);
            } catch (recErr: unknown) {
                logger.error(`[Auto-Checkout] Failed to process record ${record.id}:`, recErr);
            }
        }

        return { checkedOutCount, processedRecords: openRecords.length, skippedInsideGeofence };
    }
}

export const autoCheckoutService = new AutoCheckoutService();
