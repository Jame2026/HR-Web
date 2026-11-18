import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../../../config/database.js';
import { AutoCheckoutService, type AutoCheckoutPosition } from '../services/auto-checkout.service.js';

// Database methods are stubbed: these scenarios never touch attendance data.
test('automatic checkout requires fresh outside GPS and saves the actual departure detection time', async () => {
    const restores: (() => void)[] = [];
    const stub = (target: any, key: string, implementation: any) => {
        const original = target[key];
        target[key] = implementation;
        restores.push(() => { target[key] = original; });
    };
    const at = (time: string) => new Date(`2026-11-18T${time}:00+07:00`);
    const service = new AutoCheckoutService();
    let enabled = true;
    let overnight = false;
    let overtime = false;
    let closed = false;
    let site: any = null;
    let coordinates = true;
    let writes: any[] = [];
    let recordNotes: string | null = 'Existing note';
    let recordClockIn = '08:00';
    const position = (now: Date, overrides: Partial<AutoCheckoutPosition> = {}): AutoCheckoutPosition => ({
        employeeId: 'employee', recordId: 'record', latitude: 11.58, longitude: 104.92,
        accuracy: 10, timestamp: now.getTime(), ...overrides,
    });
    const place = { id: 'branch', name: 'Office', latitude: 11.57, longitude: 104.92, geofence_radius_m: 100,
        work_end_time: new Date('1970-01-01T17:00:00Z'),
        break_start_time: new Date('1970-01-01T12:00:00Z'), break_end_time: new Date('1970-01-01T13:00:00Z') };
    stub(prisma.system_settings, 'findUnique', async () => ({ value: 'Asia/Phnom_Penh' }));
    stub(prisma.system_settings, 'findMany', async () => [
        { key: 'auto_checkout_enabled', value: String(enabled) }, { key: 'auto_checkout_time', value: '17:30' },
    ]);
    stub(prisma.attendance_records, 'findMany', async ({ where }: any) => {
        assert.equal(where.employee_id, 'employee', 'only the authenticated employee is queried');
        assert.equal(where.id, 'record');
        return closed ? [] : [{ id: 'record', employee_id: 'employee',
            clock_in: new Date(`1970-01-01T${recordClockIn}:00Z`), notes: recordNotes,
            // Old check-in GPS must have no effect on current presence.
            clock_in_latitude: 11.57, clock_in_longitude: 104.92,
            clock_in_branch_id: 'branch', work_location_id: site?.id ?? null,
            employees: { branch_id: 'branch', first_name: 'Test', last_name: 'Employee' } }];
    });
    stub(prisma.branches, 'findMany', async () => [{ ...place, latitude: coordinates ? place.latitude : null }]);
    stub(prisma.work_locations, 'findMany', async () => site ? [site] : []);
    stub(prisma.shift_assignments, 'findMany', async () => overnight ? [{ employee_id: 'employee', shifts: { is_overnight: true } }] : []);
    stub(prisma.overtime_records, 'findMany', async () => overtime ? [{ employee_id: 'employee', time_out: new Date('1970-01-01T19:30:00Z') }] : []);
    stub(prisma.attendance_records, 'updateMany', async (args: any) => {
        assert.equal(args.where.clock_out, null, 'must not overwrite manual checkout');
        assert.equal(args.where.employee_id, 'employee');
        if (closed) return { count: 0 };
        writes.push(args); closed = true; return { count: 1 };
    });
    try {
        const evening = at('19:00');
        assert.equal((await service.run(evening)).checkedOutCount, 0, 'no GPS must skip');
        assert.equal((await service.run(evening, position(evening, { timestamp: evening.getTime() - 61000 }))).checkedOutCount, 0, 'stale GPS must skip');
        assert.equal((await service.run(evening, position(evening, { timestamp: evening.getTime() + 60000 }))).checkedOutCount, 0, 'future GPS must skip');
        assert.equal((await service.run(evening, position(evening, { latitude: 11.57 }))).checkedOutCount, 0, 'inside at 19:00 stays checked in');
        assert.equal((await service.run(evening, position(evening, { accuracy: 2000 }))).checkedOutCount, 0, 'inaccurate GPS must skip');
        assert.equal((await service.run(at('17:20'), position(at('17:20')))).checkedOutCount, 0, 'outside before cutoff must skip');
        enabled = false;
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'disabled must skip');
        enabled = true; overnight = true;
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'overnight must skip');
        overnight = false; overtime = true;
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'active approved overtime must skip');
        overtime = false; coordinates = false;
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'missing company GPS must skip');
        coordinates = true;
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 1);
        assert.equal(writes[0].data.clock_out.toISOString(), '1970-01-01T19:00:00.000Z');
        assert.equal(writes[0].data.hours_worked, 10, '08:00–19:00 minus lunch');
        assert.equal(writes[0].data.notes, 'Existing note\nAuto checkout at 07:00 PM (system)');
        assert.equal(writes[0].data.clock_out_latitude, 11.58);
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'already checked out must skip');
        assert.equal(writes.length, 1);
        closed = false; writes = []; recordNotes = null;
        assert.equal((await service.run(at('17:30'), position(at('17:30')))).checkedOutCount, 1, 'outside at cutoff closes at cutoff');
        assert.equal(writes[0].data.hours_worked, 8.5);
        closed = false; writes = []; recordClockIn = '18:00';
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 1, 'late arrival can leave after cutoff');
        assert.equal(writes[0].data.hours_worked, 1);
        closed = false; writes = [];
        site = { ...place, id: 'site', latitude: 11.58 };
        assert.equal((await service.run(evening, position(evening))).checkedOutCount, 0, 'assigned site takes precedence over branch GPS');
    } finally {
        restores.reverse().forEach((restore) => restore());
        await prisma.$disconnect();
    }
});
