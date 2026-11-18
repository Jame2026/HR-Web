import assert from 'node:assert/strict';
import { AutoCheckoutService } from '../services/auto-checkout.service.js';
import { prisma } from '../../../config/database.js';

console.log('--- Testing AutoCheckoutService ---');

async function runTests() {
    const service = new AutoCheckoutService();

    // Test 1: Service exists
    assert.ok(service, 'Service should be instantiated');

    // Test 2: Mock scenario 1: Cutoff time passed (17:35 >= 17:30) and outside geofence
    {
        const updateCalls: any[] = [];
        (prisma as any).system_settings = {
            findUnique: async () => ({ value: 'Asia/Phnom_Penh' }),
            findMany: async () => [
                { key: 'bu_auto_checkout_enabled_branch-1', value: 'true' },
                { key: 'bu_auto_checkout_time_branch-1', value: '17:30' },
                { key: 'break_start_time', value: '12:00' },
                { key: 'break_end_time', value: '13:00' },
            ],
        };
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-1',
                    employee_id: 'emp-1',
                    clock_in: new Date('1970-01-01T08:00:00.000Z'),
                    clock_in_latitude: 11.5564, // far from office
                    clock_in_longitude: 104.9282,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: {
                        id: 'emp-1',
                        branch_id: 'branch-1',
                        default_work_location_id: null,
                        first_name: 'John',
                        last_name: 'Doe',
                    },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
                return args;
            },
        };
        (prisma as any).branches = {
            findMany: async () => [
                {
                    id: 'branch-1',
                    name: 'Main HQ',
                    latitude: 11.5700, // HQ is ~1.5km away
                    longitude: 104.9200,
                    geofence_radius_m: 100,
                    work_end_time: new Date('1970-01-01T17:00:00.000Z'),
                    break_start_time: new Date('1970-01-01T12:00:00.000Z'),
                    break_end_time: new Date('1970-01-01T13:00:00.000Z'),
                },
            ],
        };
        (prisma as any).work_locations = { findMany: async () => [] };
        (prisma as any).shift_assignments = { findMany: async () => [] };
        (prisma as any).overtime_records = { findMany: async () => [] };

        // Current time: 17:35 Phnom Penh time (UTC+7 -> 10:35 UTC)
        const now = new Date('2026-11-18T10:35:00.000Z');
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 1, 'Expected 1 checked out record');
        assert.strictEqual(updateCalls.length, 1, 'Expected 1 prisma update call');
        assert.strictEqual(updateCalls[0].where.id, 'rec-1');
        assert.strictEqual(updateCalls[0].data.hours_worked, 8.5); // 08:00 to 17:30 = 9.5h - 1h break = 8.5h
        assert.ok(updateCalls[0].data.notes.includes('Auto checkout at 05:30 PM (system)'));
        console.log('✅ Test 1 Passed: Automatically checked out record when time >= 17:30 cutoff');
    }

    // Test 3: Mock scenario 2: Cutoff time not yet reached (17:15 < 17:30)
    {
        const updateCalls: any[] = [];
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-2',
                    employee_id: 'emp-2',
                    clock_in: new Date('1970-01-01T08:00:00.000Z'),
                    clock_in_latitude: null,
                    clock_in_longitude: null,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: { id: 'emp-2', branch_id: 'branch-1', default_work_location_id: null, first_name: 'Jane', last_name: 'Smith' },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
            },
        };

        // Current time: 17:15 Phnom Penh time (UTC+7 -> 10:15 UTC)
        const now = new Date('2026-11-18T10:15:00.000Z');
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should not checkout before cutoff');
        assert.strictEqual(updateCalls.length, 0, 'No update should be performed');
        console.log('✅ Test 2 Passed: Skipped records before cutoff time (17:15 < 17:30)');
    }

    // Test 4: Mock scenario 3: Branch has auto checkout disabled
    {
        const updateCalls: any[] = [];
        (prisma as any).system_settings.findMany = async () => [
            { key: 'bu_auto_checkout_enabled_branch-1', value: 'false' },
            { key: 'bu_auto_checkout_time_branch-1', value: '17:30' },
        ];
        (prisma as any).attendance_records.update = async (args: any) => {
            updateCalls.push(args);
        };

        // Current time: 18:00 Phnom Penh time
        const now = new Date('2026-11-18T11:00:00.000Z');
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should not checkout if disabled');
        assert.strictEqual(updateCalls.length, 0);
        console.log('✅ Test 3 Passed: Respected disabled auto-checkout setting');
    }

    // Test 5: Mock scenario 4: Employee is on overnight shift
    {
        const updateCalls: any[] = [];
        (prisma as any).system_settings.findMany = async () => [
            { key: 'bu_auto_checkout_enabled_branch-1', value: 'true' },
            { key: 'bu_auto_checkout_time_branch-1', value: '17:30' },
        ];
        (prisma as any).shift_assignments = {
            findMany: async () => [
                {
                    employee_id: 'emp-overnight',
                    shifts: {
                        id: 'shift-1',
                        is_overnight: true,
                        start_time: new Date('1970-01-01T17:00:00Z'),
                        end_time: new Date('1970-01-01T02:00:00Z'),
                    },
                },
            ],
        };
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-overnight',
                    employee_id: 'emp-overnight',
                    clock_in: new Date('1970-01-01T17:00:00.000Z'),
                    clock_in_latitude: null,
                    clock_in_longitude: null,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: { id: 'emp-overnight', branch_id: 'branch-1', default_work_location_id: null, first_name: 'Night', last_name: 'Guard' },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
            },
        };

        const now = new Date('2026-11-18T11:00:00.000Z'); // 18:00 local
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should skip overnight shifts');
        assert.strictEqual(updateCalls.length, 0);
        console.log('✅ Test 4 Passed: Safely skipped overnight shift worker');
    }

    // Test 6: Mock scenario 5: Employee clocked in after cutoff
    {
        const updateCalls: any[] = [];
        (prisma as any).shift_assignments.findMany = async () => [];
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-late-in',
                    employee_id: 'emp-late-in',
                    clock_in: new Date('1970-01-01T18:00:00.000Z'), // Clocked in at 18:00, after 17:30
                    clock_in_latitude: null,
                    clock_in_longitude: null,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: { id: 'emp-late-in', branch_id: 'branch-1', default_work_location_id: null, first_name: 'Late', last_name: 'Clock' },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
            },
        };

        const now = new Date('2026-11-18T12:00:00.000Z'); // 19:00 local
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should not checkout if clock_in >= cutoff');
        assert.strictEqual(updateCalls.length, 0);
        console.log('✅ Test 5 Passed: Skipped employee who clocked in after cutoff');
    }

    // Test 7: Mock scenario 6: Geofence check - employee is still inside the office
    {
        const updateCalls: any[] = [];
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-inside',
                    employee_id: 'emp-inside',
                    clock_in: new Date('1970-01-01T08:00:00.000Z'),
                    clock_in_latitude: 11.57002, // within 20m of HQ (11.5700, 104.9200)
                    clock_in_longitude: 104.92001,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: { id: 'emp-inside', branch_id: 'branch-1', default_work_location_id: null, first_name: 'Office', last_name: 'Worker' },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
            },
        };

        const now = new Date('2026-11-18T11:00:00.000Z'); // 18:00 local
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should skip employee inside company geofence');
        assert.strictEqual(result.skippedInsideGeofence, 1, 'Should register 1 skippedInsideGeofence');
        assert.strictEqual(updateCalls.length, 0);
        console.log('✅ Test 6 Passed: Safely skipped employee inside company geofence');
    }

    // Test 8: Mock scenario 7: Active approved overtime check
    {
        const updateCalls: any[] = [];
        (prisma as any).attendance_records = {
            findMany: async () => [
                {
                    id: 'rec-ot',
                    employee_id: 'emp-ot',
                    clock_in: new Date('1970-01-01T08:00:00.000Z'),
                    clock_in_latitude: null, // no GPS, but has approved overtime
                    clock_in_longitude: null,
                    notes: null,
                    clock_in_branch_id: 'branch-1',
                    work_location_id: null,
                    employees: { id: 'emp-ot', branch_id: 'branch-1', default_work_location_id: null, first_name: 'Overtime', last_name: 'Worker' },
                },
            ],
            update: async (args: any) => {
                updateCalls.push(args);
            },
        };
        (prisma as any).overtime_records = {
            findMany: async () => [
                {
                    employee_id: 'emp-ot',
                    time_out: new Date('1970-01-01T19:30:00.000Z'), // approved until 19:30
                },
            ],
        };

        const now = new Date('2026-11-18T11:00:00.000Z'); // 18:00 local (before 19:30 overtime end)
        const result = await service.run(now);

        assert.strictEqual(result.checkedOutCount, 0, 'Should skip employee with active approved overtime');
        assert.strictEqual(updateCalls.length, 0);
        console.log('✅ Test 7 Passed: Safely skipped employee with approved active overtime');
    }

    console.log('🎉 ALL 7 TEST SCENARIOS PASSED WITH 100% SUCCESS!');
}

runTests().catch((err) => {
    console.error('❌ Test failed:', err);
    process.exit(1);
});
