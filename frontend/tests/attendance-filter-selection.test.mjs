import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const hooks = 'features/attendance-scheduling/attendance-logs/hooks/';
const require = createRequire(import.meta.url);
function createLoader(browser = {}) {
  const cache = new Map();
  function load(file) {
    const path = resolve(src, file);
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function('exports', 'require', 'window', 'localStorage', compiled)(exports, (name) => {
      if (name === '@/shared/lib/apiClient') return { api: {} };
      if (name.startsWith('@/')) return load(`${name.slice(2)}.ts`);
      if (name.startsWith('.')) return load(`${resolve(dirname(path), name)}.ts`);
      return require(name);
    }, browser.window, browser.localStorage);
    return exports;
  }
  return load;
}
const load = createLoader();
const { matchAttendanceExpansionEmployee, recordsInAttendanceDateBounds, selectAttendanceRecords, sortAttendanceRecords } = load(`${hooks}attendanceRecordSelection.ts`);
const { matchAttendanceRecord } = load(`${hooks}attendanceFilterMatcher.ts`);
const defaults = {
  filterEmployeeId: 'all',
  filterBranch: '',
  filterWorkLocation: 'all',
  filterDivision: 'all',
  filterDepartment: 'all',
  filterRole: 'all',
  filterEmploymentType: 'all',
  filterEmployeeLevel: '',
  filterStatus: 'all',
  searchQuery: '',
  dateBounds: null,
  todayYMD: '2026-11-03',
};
const employee = {
  id: 'e1',
  first_name: 'Alice',
  last_name: 'Doe',
  display_name: 'Ally',
  full_name: 'Alice Marie Doe',
  division: 'Operations',
  department: 'Engineering',
  role: 'Senior Engineer',
  employee_level: 'Senior II',
  employment_type: 'Full-Time',
  contract_type: 'Temporary',
  branch_id: 'BU1',
  branches: { name: 'North Office' },
  default_work_location_id: 'W1',
  site: 'Central Yard',
  employee_code: 'E-42',
  biometric_user_id: '7',
};
function record(id, emp = employee, date = '2026-11-03') {
  return {
    id,
    employee_id: emp.id,
    employees: emp,
    date,
    status: 'present',
    clock_in: '08:00',
    clock_out: null,
    late_minutes: 0,
  };
}
const row = { ...record('r1'), notes: 'Meeting', work_location_id: 'R1', work_location: { name: 'Remote Annex' } };
const bounds = { start: '2026-11-02', end: '2026-11-04' };
const select = (records, employees = [employee], filters = {}, field = 'date', order = 'asc', holidays = []) =>
  selectAttendanceRecords(records, employees, { ...defaults, ...filters }, field, order, holidays);
const ids = (records) => records.map((item) => item.id);

test('employee expansion and record matching keep their distinct CSV and exact/substring rules', () => {
  const cases = [
    ['filterBranch', 'missing, NORTH', true, true],
    ['filterBranch', 'BU1', true, true],
    ['filterBranch', 'bu1', false, false],
    ['filterBranch', 'all', false, false],
    ['filterWorkLocation', 'missing, site:W1', true, true],
    ['filterWorkLocation', 'site:yard', true, false],
    ['filterWorkLocation', 'branch:BU1', false, true],
    ['filterWorkLocation', 'annex', false, true],
    ['filterWorkLocation', 'yard', true, true],
    ['filterDivision', 'other, OPERATIONS', true, true],
    ['filterDivision', 'oper', false, false],
    ['filterDepartment', 'ENGINEERING, other', true, true],
    ['filterDepartment', 'engineer', false, false],
    ['filterRole', 'other, engineer', true, false],
    ['filterRole', 'senior engineer', true, true],
    ['filterEmploymentType', 'full', true, false],
    ['filterEmploymentType', 'FULL-TIME', true, true],
    ['filterEmployeeLevel', 'other, senior', true, true],
    ['filterEmployeeId', 'e1,e2', false, true],
    ['filterEmployeeId', '', false, true],
    ['filterEmployeeId', 'e1', true, true],
  ];
  for (const [key, value, expansion, existing] of cases) {
    const filters = { ...defaults, [key]: value };
    assert.equal(matchAttendanceExpansionEmployee(employee, filters), expansion, `${key}=${value} expansion`);
    assert.equal(matchAttendanceRecord(row, filters), existing, `${key}=${value} record`);
  }
  assert.equal(matchAttendanceExpansionEmployee({ ...employee, employment_type: '' }, { ...defaults, filterEmploymentType: 'temp' }), true);
});

test('names match unordered tokens, raw employee IDs differ from padded record IDs and record-only text', () => {
  for (const query of ['  DOE alice ', 'Marie Ally', 'E-42 7']) {
    assert.equal(matchAttendanceExpansionEmployee(employee, { ...defaults, searchQuery: query }), true);
    assert.equal(matchAttendanceRecord(row, { ...defaults, searchQuery: query }), true);
  }
  for (const query of ['007', 'Engineer', 'Meeting', 'Remote Annex', '2026-11-03']) {
    assert.equal(matchAttendanceExpansionEmployee(employee, { ...defaults, searchQuery: query }), false);
    assert.equal(matchAttendanceRecord(row, { ...defaults, searchQuery: query }), true);
    assert.deepEqual(ids(select([row], [], { searchQuery: query })), ['r1']);
    assert.deepEqual(select([row], [employee], { searchQuery: query, dateBounds: bounds }), []);
  }
  assert.equal(matchAttendanceExpansionEmployee(employee, { ...defaults, searchQuery: 'Alice missing' }), false);
});

test('division affects bounded expansion only, and all dates never manufacture absences', () => {
  const other = { ...employee, id: 'e2', division: 'Finance' };
  const records = [record('other', other), row];
  assert.deepEqual(ids(select(records, [employee], { filterDivision: 'Finance' })), ['other', 'r1']);
  assert.deepEqual(select([], [employee]), []);
  const expanded = select(records, [employee, other], { filterDivision: 'Operations', dateBounds: bounds });
  assert.deepEqual(expanded.map((r) => [r.employee_id, r.date, r.status]), [
    ['e1', '2026-11-02', 'absent'], ['e1', '2026-11-03', 'present'], ['e1', '2026-11-04', 'scheduled'],
  ]);
  assert.deepEqual(select([row], [employee], { filterRole: 'engineer', dateBounds: bounds }), []);
  assert.deepEqual(ids(select([row], [], { filterEmployeeId: 'e1,e2' })), ['r1']);
  assert.deepEqual(select([row], [employee], { filterEmployeeId: 'e1,e2', dateBounds: bounds }), []);
});

test('bounded expansion keeps last duplicate, join dates, holidays, weekends and status matching', () => {
  const joined = { ...employee, join_date: '2026-11-03T00:00:00Z', status: 'Inactive' };
  const records = [record('first', joined), record('last', joined)];
  const expanded = select(records, [joined], { dateBounds: bounds }, 'date', 'asc', [{ date: '2026-11-04T00:00:00Z' }]);
  assert.deepEqual(expanded.map((r) => [r.id, r.status]), [['last', 'present'], [-1, 'holiday']]);
  assert.strictEqual(expanded[0], records[1]);
  assert.deepEqual(ids(select(records, [joined], { dateBounds: bounds, filterStatus: 'working' })), ['last']);
  assert.equal(select([], [employee], { dateBounds: { start: '2026-11-07', end: '2026-11-07' } })[0].status, 'holiday');
  assert.deepEqual(ids(select(records, [], { dateBounds: { start: '2026-01-01', end: '2027-01-02' }, filterDivision: 'missing' })), ['first', 'last']);
});

test('date scopes use inclusive YYYY-MM-DD prefixes and leave all-date sources unchanged', () => {
  const records = [record('before', employee, '2026-11-01'), record('start', employee, '2026-11-02T12:00:00Z'), record('end', employee, bounds.end), record('after', employee, '2026-11-05')];
  assert.strictEqual(recordsInAttendanceDateBounds(records, null), records);
  assert.deepEqual(ids(recordsInAttendanceDateBounds(records, bounds)), ['start', 'end']);
});

test('stable sorting preserves source ties, full date strings, fallback names and input arrays', () => {
  const a = record('a', { ...employee, display_name: '', full_name: 'Zed' }, '2026-11-03T12:00:00Z');
  const b = record('b', { ...employee, display_name: '', full_name: '', last_name: 'Able' }, a.date);
  const c = record('c', employee, '2026-11-03');
  const input = [a, b, c];
  assert.deepEqual(ids(sortAttendanceRecords(input, 'date', 'asc')), ['c', 'a', 'b']);
  assert.deepEqual(ids(sortAttendanceRecords(input, 'date', 'desc')), ['a', 'b', 'c']);
  assert.deepEqual(ids(sortAttendanceRecords(input, 'employee', 'asc')), ['b', 'c', 'a']);
  assert.deepEqual(ids(sortAttendanceRecords(input, 'employee', 'desc')), ['a', 'c', 'b']);
  assert.deepEqual(ids(sortAttendanceRecords(input, 'unknown', 'desc')), ['a', 'b', 'c']);
  assert.deepEqual(ids(input), ['a', 'b', 'c']);
  const twin = record('twin', employee, '2026-11-02');
  assert.deepEqual(ids(sortAttendanceRecords([c, twin], 'employee', 'desc')), ['c', 'twin']);
  const bob = { ...employee, id: 'e2', display_name: 'Bob' };
  assert.deepEqual(select([], [bob, employee], { dateBounds: bounds }, 'date', 'desc').map((r) => r.employee_id), ['e1', 'e2', 'e1', 'e2', 'e1', 'e2']);
});

const filterKey = 'hrm_attendance_filters_v3';
const pageKey = 'hrm_attendance_page_size';
function persistence(raw, legacy = '50') {
  const localStorage = { getItem: (key) => key === filterKey ? raw : legacy };
  return createLoader({ window: {}, localStorage })(`${hooks}useAttendanceFilterPersistence.ts`);
}

test('saved filters validate field types but preserve arbitrary strings and legacy JSON shapes', () => {
  const expected = {
    filterBranch: '', filterWorkLocation: 'all', filterDivision: 'all', filterDepartment: 'all',
    filterRole: 'all', filterEmploymentType: 'all', filterEmployeeLevel: '', filterStatus: 'all', pageSize: 10,
  };
  for (const raw of ['{}', '[]', 'true', '42', '"text"']) {
    assert.deepEqual(persistence(raw).getSavedAttendanceFilters(), expected);
  }
  for (const raw of [null, '', 'null', '{invalid']) {
    assert.equal(persistence(raw).getSavedAttendanceFilters(), null);
  }
  const invalid = Object.fromEntries(Object.keys(expected).map((key) => [key, key === 'pageSize' ? '100' : 123]));
  assert.deepEqual(persistence(JSON.stringify(invalid)).getSavedAttendanceFilters(), expected);
  const strings = { ...expected, filterBranch: ' , B1 ', filterRole: '', filterStatus: 'unknown', pageSize: 25 };
  assert.deepEqual(persistence(JSON.stringify(strings)).getSavedAttendanceFilters(), strings);
  const denied = createLoader({ window: {}, localStorage: { getItem() { throw new Error('denied'); } } })(`${hooks}useAttendanceFilterPersistence.ts`);
  assert.equal(denied.getSavedAttendanceFilters(), null);
  assert.throws(() => denied.getInitialAttendancePageSize(null), /denied/);
  const server = load(`${hooks}useAttendanceFilterPersistence.ts`);
  assert.equal(server.getSavedAttendanceFilters(), null);
  assert.equal(server.getInitialAttendancePageSize(null), 10);
});

test('legacy page size is used only when the validated saved size is not an allowed value', () => {
  for (const size of [10, 20, 50, 100, 500, 999999]) {
    const saved = persistence(JSON.stringify({ pageSize: size }));
    assert.equal(saved.getInitialAttendancePageSize(saved.getSavedAttendanceFilters()), size);
    assert.equal(persistence(null, String(size)).getInitialAttendancePageSize(null), size);
  }
  for (const [raw, expected] of [['{}', 10], ['{"pageSize":0}', 10], ['{"pageSize":-1}', 10], ['{"pageSize":"100"}', 10], ['{"pageSize":25}', 50], ['null', 50], ['bad', 50]]) {
    const saved = persistence(raw);
    assert.equal(saved.getInitialAttendancePageSize(saved.getSavedAttendanceFilters()), expected);
  }
  for (const legacy of [null, '', '25', 'bad', '-1']) {
    assert.equal(persistence(null, legacy).getInitialAttendancePageSize(null), 10);
  }
});
