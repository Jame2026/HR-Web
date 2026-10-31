import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clockInLateness, clockOutEarly, dayTimes, hoursWorked, resolveDailySchedule, settingsFromRows, siteSchedule, zonedParts, type DayContext,
} from '../../services/web-attendance-rules.js';

const settings = settingsFromRows([]);
const MON = '2026-11-02';
const SAT = '2026-11-07';
const SUN = '2026-11-08';
const t = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const branch = siteSchedule({ name: 'Main', work_start_time: t('07:45'), work_end_time: t('16:45'), late_grace_minutes: 5 }, null);
const ctx = (over: Partial<DayContext> = {}): DayContext => ({ employeeId: 'e1', date: MON, settings, site: branch, assignedShift: null, shifts: [], templates: [], ...over });
const min = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

test('settings default to the documented schedule', () => {
  assert.deepEqual(settings.workingDays, [1, 2, 3, 4, 5, 6]);
  assert.equal(settings.lateGraceMinutes, 15);
  assert.equal(settings.timezone, 'Asia/Phnom_Penh');
  assert.deepEqual(settingsFromRows([{ key: 'working_days', value: '[1,2,3,4,5]' }, { key: 'late_grace_minutes', value: '10' }]).workingDays, [1, 2, 3, 4, 5]);
});

test('site overrides branch and fills defaults', () => {
  const site = siteSchedule({ name: 'Main', late_grace_minutes: 5, latitude: '11.5' }, { name: 'Site A', work_end_time: t('18:00') });
  assert.equal(site?.name, 'Site A (Main)');
  assert.equal(site?.work_start_time, '07:30');
  assert.equal(site?.work_end_time, '18:00');
  assert.equal(site?.late_grace_minutes, 5);
  assert.equal(site?.latitude, 11.5);
  assert.equal(siteSchedule(null, null), null);
});

test('branch hours on weekdays; Saturday 08:00-12:00; Sunday off', () => {
  assert.equal(resolveDailySchedule(ctx()).startTime, '07:45');
  assert.equal(resolveDailySchedule(ctx({ date: SAT })).endTime, '12:00');
  assert.equal(resolveDailySchedule(ctx({ date: SUN })).isOff, true);
  assert.equal(dayTimes(ctx({ date: SUN })).workingDay, false);
});

test('late minutes count from the start; grace only decides lateness', () => {
  assert.deepEqual(clockInLateness(ctx(), min('07:50')), { status: 'ontime', lateMinutes: 0, rawLateMinutes: 5 });
  assert.deepEqual(clockInLateness(ctx(), min('08:05')), { status: 'late', lateMinutes: 20, rawLateMinutes: 20 });
});

test('template shifts apply their own grace and after-grace counting', () => {
  const shifts = [{ id: 's1', name: 'Morning', code: 'M1', time_table: [{ time_in: '07:00', time_out: '17:30' }], late_grace_minutes: 5, notes: JSON.stringify({ late_count_mode: 'after_grace' }) }];
  const templates = [{ status: 'Active', assigned_employee_ids: ['e1'], days: { mon: 'm1', sat: 'OFF' } }];
  assert.deepEqual(clockInLateness(ctx({ shifts, templates }), min('07:20')), { status: 'late', lateMinutes: 15, rawLateMinutes: 20 });
  assert.equal(dayTimes(ctx({ shifts, templates })).endTime, '17:30');
  assert.equal(resolveDailySchedule(ctx({ date: SAT, shifts, templates })).isOff, true);
});

test('shift codes like 0917 are read as hours', () => {
  const templates = [{ status: 'Active', assigned_employee_ids: ['e1'], days: { mon: '0917' } }];
  const day = resolveDailySchedule(ctx({ templates }));
  assert.equal(day.startTime, '09:00');
  assert.equal(day.endTime, '17:00');
});

test('a one-off shift sets the clock-in start, but the stored lateness follows the template/branch schedule', () => {
  const c = ctx({ assignedShift: { start_time: '09:00', end_time: '18:00' } });
  assert.equal(dayTimes(c).startTime, '09:00');
  // Same as the browser: its auto-correct ignored one-off shifts and rewrote the record against branch hours.
  assert.equal(clockInLateness(c, min('08:30')).status, 'late');
});

test('early leave stores raw minutes and needs a reason beyond grace', () => {
  const early = clockOutEarly(ctx(), min('16:35'));
  assert.equal(early.earlyMinutes, 10);
  assert.equal(early.needsReason, false);
  assert.equal(clockOutEarly(ctx(), min('16:00')).needsReason, true);
  assert.equal(clockOutEarly(ctx(), min('17:00')).earlyMinutes, 0);
});

test('hours worked exclude the break only when the span covers it', () => {
  assert.equal(hoursWorked(min('08:00') * 60, min('17:00') * 60, '12:00', '13:00'), 8);
  assert.equal(hoursWorked(min('08:00') * 60, min('12:30') * 60, '12:00', '13:00'), 4.5);
  assert.equal(hoursWorked(min('09:00') * 60, min('08:00') * 60, '12:00', '13:00'), 0);
});

test('the clock is read in the configured time zone', () => {
  assert.equal(zonedParts(new Date('2026-11-01T23:30:00Z'), 'Asia/Phnom_Penh').ymd, '2026-11-02');
  assert.equal(zonedParts(new Date('2026-11-01T23:30:00Z'), 'Asia/Phnom_Penh').time, '06:30:00');
});
