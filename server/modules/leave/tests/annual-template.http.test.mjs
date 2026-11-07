import { expect, jest, test } from '@jest/globals';
import { configureEnvironment } from '../../auth/tests/support/http-harness.mjs';

configureEnvironment('postgresql://unused:unused@127.0.0.1:1/leave_template_http_test');
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: {} }));
const { templateBreaks } = await import('../services/annual-leave-schedule.js');
const { calculateAnnualLeave } = await import('../services/annual-leave-calculation.js');

test('template shift windows determine the unpaid break', () => {
  const breaks = templateBreaks({
    employeeId: 'employee', date: '2026-11-08', assignedShift: null,
    templates: [{ status: 'Active', assigned_employee_ids: ['employee'], days: { sun: 'day' } }],
    shifts: [{ id: 'shift', code: 'day', time_table: [{ time_in: '08:00', time_out: '12:00' }, { time_in: '13:00', time_out: '17:00' }] }],
  });
  expect(breaks).toEqual([{ startMinute: 720, endMinute: 780 }]);
  expect(calculateAnnualLeave({ startMinute: 480, endMinute: 1020, breaks }, { kind: 'daily' }).days).toBe(1);
});
