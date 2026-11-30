import { beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { z } from 'zod';

function load(name, imports, sourceUrl = new URL(`../services/${name}.ts`, import.meta.url)) {
  const source = readFileSync(sourceUrl, 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(name => {
    if (!(name in imports)) throw new Error(`Unexpected import ${name}`);
    return imports[name];
  }, exports);
  return exports;
}
const flow = load('geofence-flow', {});
const siteRules = load('web-attendance-site', {});
const rules = load('web-attendance-rules', { './web-attendance-site.js': siteRules });
let stored, record, outsideSession, outsideTask, overnight, enabled, overtime, concurrentCheckout, extraSettings, siteId, dailyAssignments;
const updates = [];
const notifications = [];
const ctx = { employeeId: 'employee', date: '2026-11-18', settings: rules.settingsFromRows([]),
  site: { name: 'Office', latitude: 11.57, longitude: 104.92, geofence_radius_m: 100,
    work_start_time: '08:00', work_end_time: '17:00', break_start_time: '12:00', break_end_time: '13:00', late_grace_minutes: 15 },
  assignedShift: null, shifts: [], templates: [] };
const tx = {
  working_outside: { findFirst: async () => outsideSession },
  $executeRaw: mock.fn(async () => 0),
  attendance_geofence_days: {
    findUnique: async () => stored,
    upsert: async ({ create, update }) => { stored = stored ? { ...stored, ...update } : create; return stored; },
  },
  attendance_records: {
    findFirst: async ({ where }) => {
      assert.equal(where.employee_id, 'employee');
      return where.id && where.id !== record?.id ? null : record;
    },
    updateMany: async ({ where, data }) => {
      assert.equal(where.clock_out, null);
      assert.equal(where.employee_id, 'employee');
      if (!record || record.clock_out || concurrentCheckout) return { count: 0 };
      updates.push(data); record = { ...record, ...data }; return { count: 1 };
    },
  },
  notifications: { create: async ({ data }) => { notifications.push(data); return data; } },
};
const prisma = {
  employees: { findUnique: async () => ({ branch_id: 'branch' }) },
  system_settings: { findMany: async () => [{ key: 'auto_checkout_enabled', value: String(enabled) }, ...extraSettings] },
  overtime_records: { findMany: async () => overtime },
  shift_assignments: { findMany: async () => overnight ? [{ shifts: { is_overnight: true, start_time: '20:00', end_time: '05:00' } }] : dailyAssignments },
  $transaction: async (fn) => fn(tx),
};
const { AutoCheckoutService } = load('auto-checkout.service', {
  '../../../config/database.js': { prisma },
  './self-attendance.service.js': {
    loadDay: async (_id, now) => ({ ctx, clock: rules.zonedParts(now, 'Asia/Phnom_Penh'), defaultWorkLocationId: siteId }),
    openOutsideWork: async () => outsideTask,
  },
  './web-attendance-rules.js': rules,
  './geofence-flow.js': flow,
});
const service = new AutoCheckoutService();
const at = (time) => new Date(`2026-11-18T${time}:00+07:00`);
const position = (distance, now, overrides = {}) => ({
  latitude: ctx.site.latitude + distance / 6_371_000 * 180 / Math.PI,
  longitude: ctx.site.longitude, accuracy: 0, timestamp: now.getTime(), ...overrides,
});
const ping = (distance, time = '17:00', overrides = {}) => service.observe('employee', 'user', position(distance, at(time), overrides), at(time));
beforeEach(() => {
  stored = null;
  record = { id: 'record', clock_in: new Date('1970-01-01T08:00:00Z'), clock_out: null, notes: 'Original' };
  outsideSession = null; outsideTask = false; overnight = false; enabled = true; overtime = []; concurrentCheckout = false;
  extraSettings = []; siteId = null; ctx.site.geofence_radius_m = 100;
  dailyAssignments = [];
  ctx.assignedShift = null; ctx.templates = []; ctx.shifts = []; ctx.site.work_start_time = '08:00'; ctx.site.work_end_time = '17:00';
  updates.length = 0; notifications.length = 0; tx.$executeRaw.mock.resetCalls();
});

test('before 5 PM all distances leave attendance open and send no alerts', async () => {
  for (const distance of [0, 50, 80, 150]) assert.equal((await ping(distance, '16:59')).checkedOutCount, 0);
  assert.equal(stored, null); assert.equal(notifications.length, 0); assert.equal(updates.length, 0);
});
test('50m first alert, 80m second alert, over 100m automatic checkout at detected exit', async () => {
  assert.equal((await ping(51)).alert.title, 'Checkout Reminder (50m)');
  assert.equal((await ping(51)).alert, null);
  assert.equal((await ping(81, '17:01')).alert.title, 'Checkout Reminder (80m)');
  assert.equal((await ping(90, '17:02')).alert, null);
  const result = await ping(110, '17:03');
  assert.equal(result.checkedOutCount, 1);
  assert.equal(result.time, '17:03:00');
  assert.equal(record.clock_out.toISOString(), '1970-01-01T17:03:00.000Z');
  assert.equal(record.hours_worked, 8.05);
  assert.equal(record.notes, 'Original\nAuto checkout at 17:03:00 (system; outside 100m zone)');
  assert.equal(notifications.length, 3);
  assert.ok(notifications.every(item => item.recipient_user_id === 'user'));
  assert.equal((await ping(150, '17:04')).checkedOutCount, 0);
  assert.equal(updates.length, 1);
});
test('inside office including the 100m boundary never checks out', async () => {
  for (const distance of [0, 49, 50, 79, 80, 99, 100]) assert.equal((await ping(distance)).checkedOutCount, 0);
  assert.equal(record.clock_out, null); assert.equal(updates.length, 0);
});
test('exact 50m and 80m thresholds send the corresponding alerts', async () => {
  assert.equal((await ping(50)).alert.title, 'Checkout Reminder (50m)');
  assert.equal((await ping(80)).alert.title, 'Checkout Reminder (80m)');
});
test('returning under 50m resets notifications for a new departure', async () => {
  await ping(51); await ping(81); await ping(20);
  assert.equal((await ping(51)).alert.title, 'Checkout Reminder (50m)');
  assert.equal((await ping(81)).alert.title, 'Checkout Reminder (80m)');
  assert.equal(notifications.length, 4);
});
test('jumping directly beyond 100m checks out without waiting for earlier alerts', async () => {
  assert.equal((await ping(150)).checkedOutCount, 1);
  assert.equal(notifications.length, 1);
});
test('missing, stale, future, invalid, inaccurate or uncertain GPS cannot auto checkout', async () => {
  for (const overrides of [{ timestamp: at('16:58').getTime() }, { timestamp: at('17:01').getTime() },
    { latitude: NaN }, { longitude: 181 }, { accuracy: -1 }, { accuracy: 200 }]) {
    assert.equal((await ping(150, '17:00', overrides)).checkedOutCount, 0);
  }
  assert.equal((await ping(110, '17:00', { accuracy: 20 })).checkedOutCount, 0);
  assert.equal(flow.checkoutBand(position(150, at('17:00')), null, at('17:00')), null);
  assert.equal((await service.run()).checkedOutCount, 0, 'background jobs without GPS do nothing');
  assert.equal(updates.length, 0);
});
test('disabled automatic checkout, outside tasks, overnight shifts and active overtime are excluded', async () => {
  enabled = false; assert.equal((await ping(150)).checkedOutCount, 0);
  enabled = true; outsideTask = true; assert.equal((await ping(150)).checkedOutCount, 0);
  outsideTask = false; overnight = true; assert.equal((await ping(150)).checkedOutCount, 0);
  overnight = false; overtime = [{ time_out: new Date('1970-01-01T19:00:00Z') }];
  assert.equal((await ping(150)).checkedOutCount, 0);
  assert.equal((await ping(150, '19:00')).checkedOutCount, 1);
});
test('no check-in, prior checkout and concurrent checkout never get overwritten', async () => {
  record.clock_in = null; assert.equal((await ping(150)).checkedOutCount, 0);
  record.clock_in = new Date('1970-01-01T08:00:00Z'); record.clock_out = new Date('1970-01-01T17:00:00Z');
  assert.equal((await ping(150)).checkedOutCount, 0);
  record.clock_out = null; concurrentCheckout = true;
  assert.equal((await ping(150)).checkedOutCount, 0);
  assert.equal(updates.length, 0); assert.equal(notifications.length, 0);
});
test('legacy endpoint is scoped to the current employee and requested record', async () => {
  const now = at('17:00');
  assert.equal((await service.run(now, { ...position(150, now), employeeId: 'employee', recordId: 'other' }, 'user')).checkedOutCount, 0);
  assert.equal((await service.run(now, { ...position(150, now), employeeId: 'employee', recordId: 'record' }, 'user')).checkedOutCount, 1);
});
test('uses the existing office radius, with proportional alert defaults when unset', async () => {
  ctx.site.geofence_radius_m = 200;
  assert.equal((await ping(100)).alert.title, 'Checkout Reminder (100m)');
  assert.equal((await ping(160)).alert.title, 'Checkout Reminder (160m)');
  assert.equal((await ping(200)).checkedOutCount, 0);
  assert.equal((await ping(210)).checkedOutCount, 1);
  assert.ok(record.notes.includes('outside 200m zone'));
});
test('custom distances drive alert messages and keep the existing radius as the boundary', async () => {
  extraSettings = [{ key: 'auto_checkout_alert_distances', value: JSON.stringify({ first_m: 30, second_m: 60 }) }];
  assert.equal((await ping(30)).alert.title, 'Checkout Reminder (30m)');
  assert.equal((await ping(60)).alert.title, 'Checkout Reminder (60m)');
  assert.equal((await ping(100)).checkedOutCount, 0);
  assert.equal((await ping(110)).checkedOutCount, 1);
});
test('site alert settings override branch and company; changing settings resets alert deduplication', async () => {
  const row = (key, first_m, second_m) => ({ key, value: JSON.stringify({ first_m, second_m }) });
  extraSettings = [row('auto_checkout_alert_distances', 30, 60), row('bu_auto_checkout_alert_distances_branch', 40, 70)];
  assert.equal((await ping(40)).alert.title, 'Checkout Reminder (40m)');
  assert.equal((await ping(40)).alert, null);
  siteId = 'site'; extraSettings.push(row('site_auto_checkout_alert_distances_site', 20, 50));
  assert.equal((await ping(25)).alert.title, 'Checkout Reminder (20m)');
  assert.equal((await ping(50)).alert.title, 'Checkout Reminder (50m)');
});
test('invalid saved settings never trigger checkout or send misleading alerts', async () => {
  for (const value of ['broken', '{"first_m":80,"second_m":50}', '{"first_m":50,"second_m":150}']) {
    extraSettings = [{ key: 'auto_checkout_alert_distances', value }];
    assert.equal((await ping(200)).checkedOutCount, 0);
  }
  assert.equal(notifications.length, 0);
});
test('settings API accepts ordered distances, rejects invalid values, and allows resetting overrides', () => {
  const { systemSettingsUpdateSchema } = load('', { zod: { z }, '../../../attendance/services/geofence-flow.js': flow },
    new URL('../../system/settings/validators/system-settings.validator.ts', import.meta.url));
  const valid = (key, value) => systemSettingsUpdateSchema.safeParse({ entries: [{ key, value }] }).success;
  for (const key of ['auto_checkout_alert_distances', 'bu_auto_checkout_alert_distances_branch', 'site_auto_checkout_alert_distances_site']) {
    assert.equal(valid(key, '{"first_m":25,"second_m":75}'), true);
    assert.equal(valid(key, null), true);
    for (const value of ['broken', '{"first_m":0,"second_m":80}', '{"first_m":80,"second_m":50}',
      '{"first_m":50,"second_m":50}', '{"first_m":"50","second_m":80}', '{"first_m":50,"second_m":100001}',
      '{"first_m":50,"second_m":80,"extra":1}', 50, false]) assert.equal(valid(key, value), false);
  }
  assert.equal(valid('company_name', 'Example'), true, 'unrelated settings retain their current validation');
});
test('daily assigned shifts control 16:00, 18:00 and 19:00 checkout times', async () => {
  for (const end of ['16:00', '18:00', '19:00']) {
    stored = null; record.clock_out = null;
    ctx.assignedShift = { start_time: '07:00', end_time: end };
    const [hour] = end.split(':').map(Number);
    assert.equal((await ping(150, `${String(hour - 1).padStart(2, '0')}:59`)).checkedOutCount, 0);
    assert.equal((await ping(150, end)).checkedOutCount, 1);
    assert.ok(record.notes.includes('Auto checkout at '+end));
  }
});
test('templates use the final time window; an assigned shift overrides the template', async () => {
  ctx.templates = [{ status: 'Active', assigned_employee_ids: ['employee'], days: { wed: 'split' } }];
  ctx.shifts = [{ id: 'split', code: 'split', time_table: [{ time_in: '08:00', time_out: '12:00' }, { time_in: '13:00', time_out: '19:00' }] }];
  assert.equal((await ping(150, '12:00')).checkedOutCount, 0);
  assert.equal((await ping(150, '17:00')).checkedOutCount, 0);
  ctx.assignedShift = { start_time: '08:00', end_time: '18:00' };
  assert.equal((await ping(150, '18:00')).checkedOutCount, 1);
});
test('no assignment uses office hours; legacy cutoff settings cannot delay the shift end', async () => {
  ctx.site.work_end_time = '16:00';
  extraSettings = [{ key: 'auto_checkout_time', value: '22:00' }];
  assert.equal((await ping(150, '15:59')).checkedOutCount, 0);
  assert.equal((await ping(150, '16:00')).checkedOutCount, 1);
});
test('a morning-only shift can check out at noon and a crossing-midnight shift stays protected', async () => {
  ctx.assignedShift = { start_time: '08:00', end_time: '12:00' };
  assert.equal((await ping(150, '11:59')).checkedOutCount, 0);
  assert.equal((await ping(150, '12:00')).checkedOutCount, 1);
  record.clock_out = null; ctx.assignedShift = { start_time: '20:00', end_time: '05:00' };
  assert.equal((await ping(150, '21:00')).checkedOutCount, 0);
});
test('site enable overrides branch and company; inherited disabled policy sends no alerts', async () => {
  enabled = false;
  assert.equal((await ping(50)).alert, null);
  extraSettings = [{ key: 'bu_auto_checkout_enabled_branch', value: 'true' }];
  assert.equal((await ping(50)).alert.title, 'Checkout Reminder (50m)');
  siteId = 'site'; extraSettings.push({ key: 'site_auto_checkout_enabled_site', value: 'false' });
  assert.equal((await ping(150)).checkedOutCount, 0);
  extraSettings[1].value = 'true';
  assert.equal((await ping(150)).checkedOutCount, 1);
});
test('all daily assignments contribute to the final end regardless of selection order', async () => {
  const morning = { shifts: { start_time: '08:00', end_time: '12:00', is_overnight: false } };
  const afternoon = { shifts: { start_time: '13:00', end_time: '19:00', is_overnight: false } };
  ctx.assignedShift = { start_time: '08:00', end_time: '12:00' };
  for (const assignments of [[morning, afternoon], [afternoon, morning]]) {
    dailyAssignments = assignments;
    assert.equal((await ping(150, '12:00')).checkedOutCount, 0);
    assert.equal((await ping(150, '18:59')).checkedOutCount, 0);
  }
  assert.equal((await ping(150, '19:00')).checkedOutCount, 1);
});
test('an overnight assignment protects attendance even when a daytime assignment appears first', async () => {
  dailyAssignments = [{ shifts: { start_time: '08:00', end_time: '12:00', is_overnight: false } },
    { shifts: { start_time: '20:00', end_time: '05:00', is_overnight: true } }];
  assert.equal((await ping(150, '21:00')).checkedOutCount, 0);
});

test('an active dedicated outside session suppresses office auto checkout under the attendance lock', async () => {
  outsideSession = {id:'outside'};
  assert.equal((await ping(150)).checkedOutCount,0);
  assert.equal(record.clock_out,null);
  assert.equal(notifications.length,0);
  assert.equal(tx.$executeRaw.mock.callCount(),1);
  outsideSession = null;
  assert.equal((await ping(150)).checkedOutCount,1);
});
