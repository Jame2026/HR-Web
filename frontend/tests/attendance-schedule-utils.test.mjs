import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import ts from 'typescript';

const utils = fileURLToPath(new URL('../src/features/attendance-scheduling/attendance-logs/utils/', import.meta.url));
const storageKey = 'hrm_ops_schedule_templates_v1';
const settingsUrl = '/attendance/settings/schedule_templates';
const tableUrl = '/attendance/schedule-templates';
const shiftsUrl = '/reference/shifts';
const monday = '2026-11-09';
const employee = { id: 'employee', shift_id: 'direct' };
const template = (code, extra = {}) => ({
  id: 'template', title: 'Weekly', status: 'Active', assigned_employee_ids: ['employee'],
  days: Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(day => [day, code])), ...extra,
});
const shift = {
  id: 'direct', code: 'DAY', name: '(Legacy) Day shift', total_work_hours: 7,
  time_table: [{ time_in: '09:00', time_out: '12:00' }, { time_in: '13:00', time_out: '18:00' }],
  late_grace_minutes: 5, early_leave_grace_minutes: 10, late_count_mode: 'after_grace',
  deduct_late_from_hours: true, deduct_early_from_hours: true,
};

function loadUtils({ get = async () => [], raw, browser = true, storageFailure = false } = {}) {
  const modules = new Map();
  const store = new Map(raw === undefined ? [] : [[storageKey, raw]]);
  const calls = [];
  const warnings = [];
  const localStorage = {
    getItem(key) {
      if (storageFailure) throw new Error('Storage unavailable');
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      if (storageFailure) throw new Error('Storage unavailable');
      store.set(key, value);
    },
  };
  function load(path) {
    path = resolve(utils, path);
    if (modules.has(path)) return modules.get(path);
    const exports = {};
    modules.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const require = name => {
      if (name === '@/shared/lib/apiClient') return { api: { get: async url => {
        calls.push(url);
        return get(url);
      } } };
      if (name.startsWith('.')) return load(resolve(dirname(path), `${name}.ts`));
      throw new Error(`Unexpected dependency ${name}`);
    };
    new Function('exports', 'require', 'window', 'localStorage', 'console', compiled)(
      exports, require, browser ? {} : undefined, browser ? localStorage : undefined,
      { warn: (...args) => warnings.push(args) },
    );
    return exports;
  }
  return {
    ...load('scheduleDisplayUtils.ts'), ...load('scheduleCache.ts'),
    ...load('shiftScheduleUtils.ts'), ...load('employeeDailySchedule.ts'), calls, store, warnings,
  };
}

test('record shift precedes templates, which precede the direct shift; unmatched record codes are not parsed', () => {
  const { resolveRecordSchedule: record } = loadUtils();
  for (const explicit of [{ shift_id: 'direct' }, { shift_code: 'day' }]) {
    assert.equal(record({ date: monday, ...explicit }, employee, [shift], [template('OFF')]).shiftCode, 'DAY');
  }
  assert.equal(record({ date: monday }, employee, [shift], [template('OFF')]).shiftCode, 'OFF');
  assert.equal(record({ date: monday }, employee, [shift], [template('OFF', { status: 'Disabled' })]).shiftCode, 'DAY');
  assert.equal(record({ date: monday, shift_code: '0812' }, undefined).shiftCode, '');
});

test('templates match shift ids, codes, names and JSON/object notes without losing windows or policies', () => {
  const { resolveRecordSchedule: record, resolveEmployeeDailySchedule: daily } = loadUtils();
  for (const notes of [{ code: 'ALIAS' }, '{"code":"ALIAS"}']) {
    for (const code of ['direct', 'day', '(legacy) day shift', 'alias']) {
      const shifts = [{ ...shift, notes }];
      const resolved = record({ date: monday }, employee, shifts, [template(code)]);
      assert.deepEqual(resolved.windows.map(w => [w.time_in, w.time_out]), [['09:00 AM', '12:00 PM'], ['01:00 PM', '06:00 PM']]);
      const result = daily({ employeeId: employee.id, date: monday, shifts, templates: [template(code)] });
      assert.deepEqual([result.source, result.startTime, result.endTime, result.totalShiftHours], ['template', '09:00', '18:00', 7]);
      assert.deepEqual([result.lateGraceMinutes, result.earlyLeaveGraceMinutes, result.lateCountMode, result.deductLateFromHours, result.deductEarlyFromHours], [5, 10, 'after_grace', true, true]);
    }
  }
});

test('OFF, custom and parsed template codes keep their distinct defaults', () => {
  const { resolveRecordSchedule: record, resolveEmployeeDailySchedule: daily } = loadUtils();
  for (const [code, hours, start, end] of [[' off ', 0, '', ''], ['Custom', 8, '08:00', '17:00'], ['0812', 4, '08:00', '12:00'], ['0817', 8, '08:00', '17:00'], ['1704', 0, '17:00', '16:00']]) {
    const templates = [template(code)];
    assert.equal(record({ date: monday }, employee, [shift], templates).totalShiftHours, hours);
    const result = daily({ employeeId: employee.id, date: monday, employeeShiftId: shift.id, shifts: [shift], templates });
    assert.deepEqual([result.totalShiftHours, result.startTime, result.endTime, result.isOff], [hours, start, end, !start]);
    assert.equal(result.earlyLeaveGraceMinutes, 0);
    assert.equal(result.deductLateFromHours, undefined);
  }
});

test('one-off assignments override OFF templates and retain assignment-specific grace defaults', () => {
  const { resolveEmployeeDailySchedule: daily } = loadUtils();
  const input = { employeeId: employee.id, date: '2026-11-08', templates: [template('OFF')], employeeShiftId: shift.id, shifts: [shift] };
  const result = daily({ ...input, assignedShift: { start_time: '12:00 AM', end_time: '12:00 PM' } });
  assert.deepEqual([result.source, result.startTime, result.endTime, result.totalShiftHours, result.lateGraceMinutes, result.earlyLeaveGraceMinutes], ['assignment', '00:00', '12:00', 8, 15, 15]);
  assert.equal(result.lateCountMode, undefined);
  assert.equal(daily({ ...input, assignedShift: { start_time: '', end_time: '12:00' } }).isOff, true);
});

test('direct shifts override weekends; otherwise weekends precede branch times and retain branch grace', () => {
  const { resolveEmployeeDailySchedule: daily, resolveRecordSchedule: record } = loadUtils();
  const branch = { work_start_time: '10:00:00', work_end_time: '19:00:00', late_grace_minutes: 2, early_leave_grace_minutes: 3 };
  for (const [date, code, hours, source] of [['2026-11-08', 'OFF', 0, 'default'], ['2026-11-07', '0812', 4, 'default'], [monday, 'BRANCH', 8, 'branch']]) {
    const result = daily({ date, branch });
    assert.deepEqual([result.shiftCode, result.totalShiftHours, result.source], [code, hours, source]);
    assert.equal(result.lateGraceMinutes, hours ? 2 : 0);
    assert.equal(record({ date }, undefined).totalShiftHours, hours);
    assert.equal(daily({ date, branch, employeeShiftId: shift.id, shifts: [shift] }).source, 'employee_shift');
  }
  assert.equal(daily({ date: monday, branch }).startTime, '10:00');
  assert.equal(daily({ date: monday }).shiftCode, 'DEFAULT');
  assert.equal(record({ date: monday }, undefined).windows.length, 2);
});

test('notes and display/default windows preserve builder fallbacks and explicit zero/false policy values', () => {
  const { resolveRecordSchedule: record, time12To24, formatWindowTime } = loadUtils();
  const legacy = { id: 'legacy', name: '(Old) Legacy', total_work_hours: 0, late_grace_minutes: 0, deduct_late_from_hours: false,
    notes: JSON.stringify({ code: 'LEG', total_work_hours: 6, late_grace_minutes: 20, deduct_late_from_hours: true, time_table: [{ time_in: '7:30', time_out: '14:30' }] }) };
  const built = record({ shift_id: 'legacy' }, undefined, [legacy]);
  assert.deepEqual([built.shiftTitle, built.totalShiftHours, built.lateGraceMinutes, built.deductLateFromHours], ['LEG - Legacy', 6, 0, false]);
  assert.equal(built.windows[0].time_in, '07:30 AM');
  assert.equal(record({ shift_id: 'x' }, undefined, [{ id: 'x', notes: '{', time_display: '10:00 - 19:00' }]).windows[0].time_out, '07:00 PM');
  assert.equal(record({ shift_id: 'x' }, undefined, [{ id: 'x' }]).totalShiftHours, 8);
  assert.deepEqual([time12To24(' 1:05:00 pm '), time12To24('invalid'), time12To24(null), formatWindowTime('invalid')], ['13:05', null, null, 'invalid']);
});

test('memory templates are shared by record/daily resolution, but nonempty explicit templates win', () => {
  const u = loadUtils();
  u.setMemoryCachedScheduleTemplates([template('OFF')]);
  assert.equal(u.resolveRecordSchedule({ date: monday, employee_id: employee.id }, undefined).shiftCode, 'OFF');
  assert.equal(u.resolveEmployeeDailySchedule({ date: monday, employeeId: employee.id }).isOff, true);
  assert.equal(u.resolveEmployeeDailySchedule({ date: monday, employeeId: employee.id, templates: [template('0812')] }).totalShiftHours, 4);
});

test('enrichment preserves grace boundaries, count modes, sequential rounding, status and deduction flags', () => {
  const { enrichAttendanceRecordWithDynamicSchedule: enrich } = loadUtils();
  const base = { date: monday, clock_in: '09:31', clock_out: '17:49', status: 'present', hours_worked: 8 };
  const after = enrich(base, employee.id, [template('DAY')], [shift]);
  assert.deepEqual([after.status, after.late_minutes, after.early_leave_minutes, after.hours_worked], ['late', 26, 11, 7.39]);
  const from = enrich(base, employee.id, [template('DAY')], [{ ...shift, late_count_mode: 'from_start', deduct_late_from_hours: false, deduct_early_from_hours: false }]);
  assert.deepEqual([from.late_minutes, from.hours_worked], [31, 8]);
  const boundary = enrich({ ...base, clock_in: '09:05', clock_out: '17:50', status: 'late' }, employee.id, [template('DAY')], [shift]);
  assert.deepEqual([boundary.status, boundary.late_minutes, boundary.early_leave_minutes, boundary.hours_worked], ['ontime', 0, 0, 8]);
  assert.equal(enrich({ ...base, hours_worked: 0.1 }, employee.id, [template('DAY')], [shift]).hours_worked, 0);
  assert.equal(enrich({ ...base, status: 'leave' }, employee.id, [template('DAY')], [shift]).status, 'leave');
  assert.equal(base.hours_worked, 8);
});

test('enrichment leaves missing-clock/OFF records untouched and retains early minutes without clock-out', () => {
  const { enrichAttendanceRecordWithDynamicSchedule: enrich } = loadUtils();
  const record = { date: monday, status: 'present', clock_in: '08:00', early_leave_minutes: 9 };
  assert.equal(enrich(record, employee.id, [template('OFF')]), record);
  const noClock = { ...record, clock_in: null };
  assert.equal(enrich(noClock, employee.id), noClock);
  assert.equal(enrich(record, employee.id).early_leave_minutes, 9);
});

test('concurrent callers share each fetch and successful settings bypass the table', async () => {
  const pending = [];
  const templates = [template('OFF')];
  const u = loadUtils({ get: url => new Promise(resolve => {
    pending.push(() => resolve(url === settingsUrl ? { value: JSON.stringify(templates) } : [shift]));
  }) });
  const requests = [u.getOrFetchScheduleTemplates(), u.getOrFetchScheduleTemplates(), u.getOrFetchShifts(), u.getOrFetchShifts()];
  assert.deepEqual(u.calls, [settingsUrl, shiftsUrl]);
  pending.forEach(resolve => resolve());
  const [first, second, shifts, sameShifts] = await Promise.all(requests);
  assert.equal(first, second);
  assert.equal(shifts, sameShifts);
  assert.equal(await u.getOrFetchScheduleTemplates(), first);
  assert.equal(await u.getOrFetchShifts(), shifts);
  assert.deepEqual(JSON.parse(u.store.get(storageKey)), templates);
  assert.deepEqual(u.calls, [settingsUrl, shiftsUrl]);
});

test('invalidation drops pending requests without cancelling their later cache writes', async () => {
  for (const method of ['getOrFetchScheduleTemplates', 'getOrFetchShifts']) {
    const pending = [];
    const u = loadUtils({ browser: false, get: () => new Promise(resolve => pending.push(resolve)) });
    const response = code => method === 'getOrFetchShifts' ? [{ ...shift, code }] : { value: [template(code)] };
    const oldRequest = u[method]();
    u.invalidateScheduleUtilsCache();
    const newRequest = u[method]();
    assert.equal(pending.length, 2);
    pending[1](response('NEW'));
    const fresh = await newRequest;
    assert.equal(await u[method](), fresh);
    pending[0](response('OLD'));
    const stale = await oldRequest;
    assert.equal(await u[method](), stale);
    assert.equal(u.calls.length, 2);
  }
});

test('invalid, empty and failed settings fall back to legacy table mapping', async () => {
  const row = { id: 'row', title: 'Legacy', monday: '0812', status: 'Disabled', schedule_template_assignments: [{ employee_id: 'employee' }] };
  for (const value of ['{', '[]', '{}', null, new Error('offline')]) {
    const u = loadUtils({ get: async url => { if (url === tableUrl) return [row]; if (value instanceof Error) throw value; return { value }; } });
    const [loaded] = await u.getOrFetchScheduleTemplates();
    assert.deepEqual(loaded, { id: 'row', title: 'Legacy', site_id: undefined, site_name: 'All', days: { mon: '0812', tue: 'OFF', wed: 'OFF', thu: 'OFF', fri: 'OFF', sat: 'OFF', sun: 'OFF' }, total_employee: 1, assigned_employee_ids: ['employee'], remark: '', status: 'Disabled', created_at: undefined });
    assert.deepEqual(u.calls, [settingsUrl, tableUrl]);
    assert.equal(JSON.parse(u.store.get(storageKey))[0].id, 'row');
  }
});

test('table mapping errors remain retryable rather than caching an empty successful result', async () => {
  const u = loadUtils({ get: async url => url === tableUrl ? [null] : { value: null } });
  assert.deepEqual(await u.getOrFetchScheduleTemplates(), []);
  assert.deepEqual(await u.getOrFetchScheduleTemplates(), []);
  assert.deepEqual(u.calls, [settingsUrl, tableUrl, settingsUrl, tableUrl]);
  assert.equal(u.warnings.length, 2);
});

test('localStorage warms memory, explicit empty memory suppresses fetching, and invalidation retains storage', async () => {
  const u = loadUtils({ raw: JSON.stringify([template('OFF')]) });
  assert.equal((await u.getOrFetchScheduleTemplates())[0].days.mon, 'OFF');
  u.setMemoryCachedScheduleTemplates([]);
  assert.deepEqual(await u.getOrFetchScheduleTemplates(), []);
  u.invalidateScheduleUtilsCache();
  assert.equal((await u.getOrFetchScheduleTemplates())[0].days.mon, 'OFF');
  assert.deepEqual(u.calls, []);
});

test('empty/malformed/blocked storage and absent window still allow fetching and ignored write failures', async () => {
  for (const options of [{ raw: '[]' }, { raw: '{' }, { raw: '{}' }, { storageFailure: true }, { browser: false }]) {
    const u = loadUtils({ ...options, get: async () => ({ value: [template('0812')] }) });
    assert.equal((await u.getOrFetchScheduleTemplates())[0].days.mon, '0812');
    assert.deepEqual(u.calls, [settingsUrl]);
  }
});

test('template failures cache empty results; shift failures retry; invalidation clears both fetched flags', async () => {
  const u = loadUtils({ get: async () => { throw new Error('offline'); } });
  assert.deepEqual(await u.getOrFetchScheduleTemplates(), []);
  assert.deepEqual(await u.getOrFetchScheduleTemplates(), []);
  assert.deepEqual(await u.getOrFetchShifts(), []);
  assert.deepEqual(await u.getOrFetchShifts(), []);
  assert.deepEqual(u.calls, [settingsUrl, tableUrl, shiftsUrl, shiftsUrl]);
  assert.equal(u.warnings.length, 2);
  u.invalidateScheduleUtilsCache();
  await u.getOrFetchScheduleTemplates();
  assert.deepEqual(u.calls.slice(-2), [settingsUrl, tableUrl]);
  const empty = loadUtils();
  await empty.getOrFetchShifts();
  await empty.getOrFetchShifts();
  empty.invalidateScheduleUtilsCache();
  await empty.getOrFetchShifts();
  assert.deepEqual(empty.calls, [shiftsUrl, shiftsUrl]);
});
