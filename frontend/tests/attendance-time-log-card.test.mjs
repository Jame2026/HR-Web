import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = new URL('../src/features/attendance-scheduling/attendance-logs/', import.meta.url);
function load(file, mocks = {}, timeout = setTimeout) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'exports', 'setTimeout', code)(id => mocks[id] ?? require(id), exports, timeout);
  return exports;
}
const { AttendanceCardPunches } = load('components/AttendanceCardPunches.tsx', {
  '@/hooks/useUiText': { useUiText: () => text => `translated:${text}` },
  '../constants': load('constants.ts'),
  './AutoCheckoutChip': load('components/AutoCheckoutChip.tsx', {
    '@/hooks/useUiText': { useUiText: () => text => `translated:${text}` },
  }),
});
const record = { clock_in: '09:05:00', clock_out: '18:10:00', status: 'ontime', late_minutes: 0, notes: null };
function assertBubbles(node) {
  if (!node || typeof node !== 'object') return;
  assert.equal(node.props.onClick, undefined);
  assert.equal(node.props.onClickCapture, undefined);
  for (const child of [node.props.children].flat()) assertBubbles(child);
}
for (const [name, changes, color, label] of [
  ['ordinary', {}, null, null],
  ['ordinary late/rejected note', { status: 'late', notes: 'Rejected correction' }, null, null],
  ['request', { notes: '[Time Request] Approved' }, 'emerald', 'Time Request'],
  ['late status', { notes: '[Time Request]', status: 'late' }, 'orange', 'Time Request'],
  ['late minutes', { notes: '[Time Request]', late_minutes: 7 }, 'orange', 'Time Request'],
  ['rejected before late', { notes: '[Time Request] REJECTED', status: 'late' }, 'red', 'Rejected'],
  ['rejected absent', { notes: '[Time Request] Rejected', status: 'absent' }, 'red', 'Rejected'],
]) {
  test(`punch panel: ${name} preserves styling, labels, times and bubbling`, () => {
    const panel = AttendanceCardPunches({ record: { ...record, ...changes }, isWorkingNow: false });
    assert.equal(panel.type, 'div');
    assertBubbles(panel);
    const html = renderToStaticMarkup(panel);
    assert.match(html, /grid grid-cols-2 gap-2 p-3 rounded-2xl mb-3 text-center transition-all/);
    assert.match(html, /translated:Check In/);
    assert.match(html, /translated:Check Out/);
    assert.match(html, /9:05 AM/);
    assert.match(html, /6:10 PM/);
    if (color) {
      assert.ok(html.includes(`border-${color}-500 bg-${color}-50/40 dark:bg-${color}-950/20 shadow-2xs`));
      const shade = color === 'orange' ? 500 : 600;
      assert.ok(html.includes(`bg-${color}-${shade} dark:bg-${color}-${shade + 100}`));
      assert.ok(html.includes(`translated:${label}`));
      assert.ok(html.includes(label === 'Rejected' ? 'ri-close-circle-line' : 'ri-history-line'));
    } else {
      assert.match(html, /border border-border bg-muted/);
      assert.doesNotMatch(html, /translated:Time Request|translated:Rejected|col-span-2/);
    }
  });
}
test('auto checkout badge appears only for an automatic checkout record', () => {
  const ordinary = renderToStaticMarkup(AttendanceCardPunches({ record, isWorkingNow: false }));
  assert.doesNotMatch(ordinary, /translated:Auto Checkout/);
  const automatic = renderToStaticMarkup(AttendanceCardPunches({
    record: { ...record, notes: 'Auto checkout at 18:10' },
    isWorkingNow: false,
  }));
  assert.match(automatic, /translated:Auto Checkout/);
  assert.match(automatic, /ri-time-line/);
});
test('working panel replaces checkout only, with translated label and pulse', () => {
  const html = renderToStaticMarkup(AttendanceCardPunches({ record, isWorkingNow: true }));
  assert.match(html, /9:05 AM/);
  assert.match(html, /translated:Working/);
  assert.match(html, /bg-sky-500 animate-pulse/);
  assert.doesNotMatch(html, /6:10 PM/);
  const empty = renderToStaticMarkup(AttendanceCardPunches({ record: { ...record, clock_out: null }, isWorkingNow: false }));
  assert.match(empty, /—/);
  assert.doesNotMatch(empty, /translated:Working/);
});

// Execute the real hook with stable state setters, effect dependencies and cleanup.
function scheduleHarness(initial = {}) {
  const slots = [];
  const requests = [];
  const timers = [];
  let cursor = 0;
  let pending = [];
  let props = { employeeId: '', employees: [], activeBranchId: 'active', ...initial };
  const same = (a, b) => a && b && a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
  const react = {
    useState(initialValue) {
      const index = cursor++;
      if (!slots[index]) {
        const slot = { value: initialValue };
        slot.set = value => { slot.value = typeof value === 'function' ? value(slot.value) : value; };
        slots[index] = slot;
      }
      return [slots[index].value, slots[index].set];
    },
    useCallback(callback, deps) {
      const index = cursor++;
      if (!same(slots[index]?.deps, deps)) slots[index] = { callback, deps };
      return slots[index].callback;
    },
    useEffect(effect, deps) {
      const index = cursor++;
      if (!same(slots[index]?.deps, deps)) pending.push(() => {
        slots[index]?.cleanup?.();
        slots[index] = { deps, cleanup: effect() };
      });
    },
  };
  const { useTimeLogEmployeeSchedule } = load('hooks/useTimeLogEmployeeSchedule.ts', {
    react,
    '@/shared/lib/apiClient': { api: { get(url) {
      const request = { url, ...Promise.withResolvers() };
      requests.push(request);
      return request.promise;
    } } },
  }, (callback, delay) => timers.push({ callback, delay }));
  return {
    requests, timers,
    render(next = {}) {
      props = { ...props, ...next };
      cursor = 0;
      pending = [];
      const result = useTimeLogEmployeeSchedule(props);
      for (const effect of pending) effect();
      return result;
    },
    unmount() { for (const slot of slots) slot.cleanup?.(); },
  };
}
const fallback = {
  work_locations: { work_start_time: '07:00:00', late_grace_minutes: 8 },
  branches: { work_start_time: '06:00:00', late_grace_minutes: 12 },
};
const shift = { start_time: '08:00:00', late_grace_minutes: 4 };
const notes = { late_grace_minutes: 0, time_table: [{ time_in: '10:30:00' }] };
for (const [name, data, expected] of [
  ['shift fields beat location and branch', { ...fallback, shifts: shift }, ['08:00', 4]],
  ['object notes override shift fields', { ...fallback, shifts: { ...shift, notes } }, ['10:30', 0]],
  ['JSON notes override shift fields', { shifts: { ...shift, notes: JSON.stringify(notes) } }, ['10:30', 0]],
  ['invalid notes preserve fields', { shifts: { ...shift, notes: '{bad' } }, ['08:00', 4]],
  ['location fills missing grace only', { ...fallback, shifts: { start_time: '08:00' } }, ['08:00', 8]],
  ['location fills missing start only', { ...fallback, shifts: { late_grace_minutes: 0 } }, ['07:00', 0]],
  ['location with start blocks branch grace', { ...fallback, work_locations: { work_start_time: '07:00' } }, ['07:00', 15]],
  ['location without start falls back to branch', { ...fallback, work_locations: { late_grace_minutes: 2 } }, ['06:00', 12]],
  ['missing configuration keeps defaults', {}, ['09:00', 15]],
  ['working hour overrides notes', { shifts: { ...shift, notes }, working_hour: '10:45 PM - 7:00 AM' }, ['22:45', 0]],
  ['midnight working hour', { working_hour: '12:00 am' }, ['00:00', 15]],
  ['noon working hour', { working_hour: '12:00 PM' }, ['12:00', 15]],
  ['24 hour working hour', { working_hour: '16:25' }, ['16:25', 15]],
  ['invalid working hour keeps shift', { shifts: shift, working_hour: 'invalid' }, ['08:00', 4]],
]) {
  test(`employee schedule: ${name}`, async () => {
    const h = scheduleHarness({ employeeId: 'employee' });
    h.render();
    h.requests[0].resolve(data);
    await setImmediate();
    const current = h.render();
    assert.deepEqual([current.workStartTime, current.graceMinutes], expected);
    assert.equal(current.employeeBuId, 'active');
  });
}
test('local employee loads first, API replaces branch/sites, and refresh lasts 250ms', async () => {
  const h = scheduleHarness({ employeeId: 'employee', employees: [
    { id: 'employee', branch_id: 'local', branches: { name: 'Local' }, default_work_location_id: 'local-site' },
  ] });
  const first = h.render();
  assert.deepEqual(h.requests.map(r => r.url), ['/reference/work-locations', '/employees/employee']);
  assert.equal(h.render().employeeBranchName, 'Local');
  h.requests[0].resolve([{ id: 'local-site', branch_id: 'local' }, { id: 'other', branch_id: 'other' }]);
  await setImmediate();
  assert.equal(h.render().logSiteId, 'local-site');
  h.requests[1].resolve({ branch_id: 'remote', branches: { name: 'Remote' }, default_work_location_id: 'remote-site' });
  await setImmediate();
  h.requests[2].resolve([{ id: 'remote-site', branch_id: 'remote' }]);
  await setImmediate();
  const current = h.render();
  assert.equal(current.employeeBuId, 'remote');
  assert.equal(current.employeeBranchName, 'Remote');
  assert.deepEqual(current.sites, [{ id: 'remote-site', branch_id: 'remote' }]);
  assert.equal(current.logSiteId, 'remote-site');
  assert.equal(current.loadSitesForBu, first.loadSitesForBu);
  assert.equal(current.setWorkStartTime, first.setWorkStartTime);
  assert.equal(current.refreshingSites, true);
  assert.deepEqual(h.timers.map(t => t.delay), [250, 250]);
  for (const timer of h.timers) timer.callback();
  assert.equal(h.render().refreshingSites, false);
});
test('site refresh retains old values on empty/failure; missing preference clears selection; employee clear keeps schedule', async () => {
  const h = scheduleHarness();
  h.render();
  const sites = [{ id: 'site', branch_id: 'branch' }];
  h.render().setSites(sites);
  h.render().setLogSiteId('site');
  h.render().setWorkStartTime('11:00');
  h.render().setGraceMinutes(3);
  for (const response of [[], null, new Error('offline')]) {
    const loading = h.render().loadSitesForBu('branch', 'site');
    const request = h.requests.at(-1);
    if (response instanceof Error) request.reject(response);
    else request.resolve(response);
    await loading;
    assert.deepEqual(h.render().sites, sites);
    assert.equal(h.render().logSiteId, 'site');
  }
  const loading = h.render().loadSitesForBu('branch', 'missing');
  h.requests.at(-1).resolve(sites);
  await loading;
  assert.equal(h.render().logSiteId, '');
  h.render({ employeeId: 'selected' });
  h.render({ employeeId: '' });
  assert.deepEqual(h.render().sites, []);
  assert.equal(h.render().employeeBuId, null);
  assert.equal(h.render().employeeBranchName, null);
  assert.deepEqual([h.render().workStartTime, h.render().graceMinutes], ['11:00', 3]);
});
test('employee, employee-list and active-branch changes cancel stale lookups; unmount cancels latest', async () => {
  const h = scheduleHarness({ employeeId: 'old' });
  h.render();
  h.render({ employeeId: 'new' });
  h.render({ employees: [] });
  h.render({ activeBranchId: 'changed' });
  assert.equal(h.requests.length, 4);
  for (const request of h.requests.slice(0, 3)) request.resolve({ branch_id: 'stale', shifts: shift });
  await setImmediate();
  assert.equal(h.requests.length, 4);
  assert.equal(h.render().employeeBuId, null);
  assert.equal(h.render().workStartTime, '09:00');
  h.unmount();
  h.requests[3].resolve({ branch_id: 'unmounted', shifts: shift });
  await setImmediate();
  assert.equal(h.requests.length, 4);
  assert.equal(h.render().employeeBuId, null);
});
