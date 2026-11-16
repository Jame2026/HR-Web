import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));

// Run the real mutation/action hooks with controlled time, location and API boundaries.
function harness({ time = '09:00', checkedIn = false, allowed = true, fail = false, outside = false } = {}) {
  let now = `2026-11-16T${time}:00+07:00`;
  const states = [];
  let cursor = 0;
  const posts = [];
  const reloads = [];
  let locations = 0;
  let locationGate;
  let afterLocation;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
    },
    useRef(initial) { const index = cursor++; return states[index] ??= { current: initial }; },
    useCallback: fn => fn,
    useEffect() {},
  };
  const overrides = {
    react,
    '@/shared/lib/apiClient': { api: { post: async (url, body) => {
      posts.push({ url, body });
      if (fail) throw new Error('Network unavailable');
      return { time: `${time}:00`, rawLateMinutes: 60, record: { status: 'late', late_minutes: 60 }, hoursWorked: 8, earlyMinutes: 1, earlyLeave: checkedIn };
    } } },
    '@/lib/attendanceNotify': { notifyAttendanceEvent() {} },
    './useGeofenceCheckIn': { useGeofenceCheckIn: () => ({
      verifyLocation: async () => { locations++; if (locationGate) await locationGate; afterLocation?.(); return { allowed, distance: 10 }; },
      resetCheckInFlow() {}, checkInStep: 'idle',
    }) },
  };
  const cache = new Map();
  class Clock extends Date { constructor(value) { super(value ?? now); } }
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const code = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const resolve = specifier => {
      if (overrides[specifier]) return overrides[specifier];
      if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return require(specifier);
      const base = specifier.startsWith('@/') ? path.join(sourceRoot, specifier.slice(2)) : path.resolve(path.dirname(file), specifier);
      const dependency = ['.ts', '.tsx'].map(suffix => base + suffix).find(existsSync);
      if (!dependency) throw new Error(`Cannot resolve ${specifier}`);
      return load(dependency);
    };
    new Function('require', 'exports', 'Date', 'setTimeout', code)(resolve, exports, Clock, () => 0);
    return exports;
  }
  const { useCheckInMutations } = load(path.join(sourceRoot, 'features/self-service/hooks/useCheckInMutations.ts'));
  const props = {
    employeeId: 'employee', employeeName: 'Example Employee', today: '2026-11-16',
    loading: false, branchLoading: false, branch: { name: 'Office' },
    todayRecord: checkedIn ? { id: 'attendance', clock_in: '08:00:00' } : null,
    todayOutsideWork: outside ? { work_status: 'checked_in' } : null,
    isCheckedIn: checkedIn, isCheckedOut: false,
    loadRecords: async (...args) => { reloads.push(args); },
    reasonSchedule: { timezone: 'Asia/Phnom_Penh', workStartTime: '08:00', workEndTime: '17:00', lateGraceMinutes: 15 },
  };
  return {
    posts, reloads,
    get locations() { return locations; },
    render() { cursor = 0; return useCheckInMutations(props); },
    blockLocation(promise) { locationGate = promise; },
    crossLateBoundary() { afterLocation = () => { now = '2026-11-16T08:16:00+07:00'; }; },
  };
}

test('late check-in waits for a nonblank reason, then saves it and refreshes attendance', async () => {
  const h = harness();
  await h.render().handleRequestClockIn();
  assert.equal(h.render().reasonAction, 'late-in');
  assert.equal(h.locations, 0);
  assert.equal(h.posts.length, 0);
  await h.render().submitAttendanceReason('   ');
  assert.equal(h.posts.length, 0);
  await h.render().submitAttendanceReason(' Traffic delay ');
  assert.deepEqual(h.posts, [{ url: '/attendance/check-in', body: { notes: 'Late check-in reason: Traffic delay' } }]);
  assert.equal(h.locations, 1);
  assert.equal(h.render().reasonAction, null);
  assert.deepEqual(h.reloads, [[false, true]]);
});

test('any early checkout opens the form and sends its reason, including within end grace', async () => {
  const h = harness({ time: '16:59', checkedIn: true });
  await h.render().handleClockOut();
  assert.equal(h.render().reasonAction, 'early-out');
  assert.equal(h.posts.length, 0);
  await h.render().submitAttendanceReason('Medical appointment');
  assert.deepEqual(h.posts, [{ url: '/attendance/check-out', body: { earlyReason: 'Medical appointment' } }]);
  assert.equal(h.render().reasonAction, null);
  assert.deepEqual(h.reloads, [[false, true]]);
});

test('on-time check-in at the grace boundary and checkout at shift end submit directly', async () => {
  for (const [time, checkedIn, action] of [['08:15', false, 'handleRequestClockIn'], ['17:00', true, 'handleClockOut']]) {
    const h = harness({ time, checkedIn });
    await h.render()[action]();
    assert.equal(h.render().reasonAction, null);
    assert.equal(h.posts.length, 1);
    assert.deepEqual(h.posts[0].body, {});
  }
});

test('cancel never writes attendance, and location or API failures keep the form open', async () => {
  const cancelled = harness();
  await cancelled.render().handleRequestClockIn();
  cancelled.render().cancelAttendanceReason();
  assert.equal(cancelled.render().reasonAction, null);
  assert.equal(cancelled.posts.length, 0);
  for (const options of [{ allowed: false }, { fail: true }]) {
    const h = harness(options);
    await h.render().handleRequestClockIn();
    await h.render().submitAttendanceReason('Traffic');
    assert.equal(h.render().reasonAction, 'late-in');
    assert.equal(h.render().processing, false);
    assert.equal(h.posts.length, options.fail ? 1 : 0);
  }
});

test('a second submit cannot duplicate a pending location lookup or attendance write', async () => {
  const h = harness();
  await h.render().handleRequestClockIn();
  let release;
  h.blockLocation(new Promise(resolve => { release = resolve; }));
  const first = h.render().submitAttendanceReason('Traffic');
  await h.render().submitAttendanceReason('Traffic');
  assert.equal(h.locations, 1);
  release();
  await first;
  assert.equal(h.posts.length, 1);
});

test('GPS lookup crossing the late boundary opens the reason form instead of writing', async () => {
  const h = harness({ time: '08:15' });
  h.crossLateBoundary();
  await h.render().handleRequestClockIn();
  assert.equal(h.render().reasonAction, 'late-in');
  assert.equal(h.posts.length, 0);
});

test('outside-work assignments cannot bypass the office attendance restriction', async () => {
  const h = harness({ outside: true });
  await h.render().handleRequestClockIn();
  assert.equal(h.locations, 0);
  assert.equal(h.posts.length, 0);
});
