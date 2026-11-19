import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = new URL('../src/features/attendance-scheduling/attendance-logs/', import.meta.url);
function load(file, mocks) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('require', 'exports', 'window', code)(id => mocks[id] ?? require(id), exports, mocks.window);
  return exports;
}
function hooks() {
  const slots = [];
  let cursor = 0;
  let effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!slots[i]) {
        const slot = { value: typeof initial === 'function' ? initial() : initial };
        slot.set = value => { slot.value = typeof value === 'function' ? value(slot.value) : value; };
        slots[i] = slot;
      }
      return [slots[i].value, slots[i].set];
    },
    useRef(value) { const i = cursor++; return slots[i] ??= { current: value }; },
    useMemo(fn, deps) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) slots[i] = { value: fn(), deps };
      return slots[i].value;
    },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!same(slots[i]?.deps, deps)) effects.push(() => {
        slots[i]?.cleanup?.();
        slots[i] = { deps, cleanup: fn() };
      });
    },
  };
  return {
    react,
    render(fn) { cursor = 0; effects = []; const result = fn(); effects.forEach(fn => fn()); return result; },
    unmount() { slots.forEach(slot => slot.cleanup?.()); },
  };
}
const text = { uiText: value => value };
function navigation(query = '', permissions = {}) {
  const h = hooks();
  let params = new URLSearchParams(query);
  const events = new Map();
  const notices = [];
  const setParams = change => { params = change(params); };
  const window = {
    location: { search: '' },
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: (name, fn) => { if (events.get(name) === fn) events.delete(name); },
  };
  const { useAttendancePageNavigation } = load('hooks/useAttendancePageNavigation.ts', {
    react: h.react, window, 'react-router-dom': { useSearchParams: () => [params, setParams] },
    '@/i18n/ui-text': text, '@/components/Toast': { toast: (...args) => notices.push(args) },
  });
  let options = { canAttendance: true, canShifts: true, canCreateTimeRequest: true, ...permissions };
  return {
    events, notices, window, unmount: h.unmount, params: () => params,
    render(next) { options = { ...options, ...next }; return h.render(() => useAttendancePageNavigation(options)); },
  };
}
test('main tab permissions, invalid tabs and request permission fallback retain their priorities', () => {
  for (const tab of ['', 'invalid', 'attendance', 'attendance-schedule', 'schedule-templates', 'shifts', 'working-hours']) {
    for (const canAttendance of [true, false]) for (const canShifts of [true, false]) {
      const requested = ['', 'invalid'].includes(tab) ? 'attendance' : tab;
      let expected = requested;
      if (requested === 'attendance' && !canAttendance && canShifts) expected = 'attendance-schedule';
      if (requested !== 'attendance' && canAttendance && !canShifts) expected = 'attendance';
      const h = navigation(`tab=${tab}&view=request-for`, { canAttendance, canShifts, canCreateTimeRequest: false });
      assert.equal(h.render().activeMainTab, expected);
      assert.equal(h.render().activeSubView, 'time-requests');
      assert.equal(h.render().isTimeRequestForm, false);
      h.unmount();
    }
  }
});
test('navigation preserves other URL filters, slide direction, detail reset and event cleanup', () => {
  const h = navigation('subTab=summary&page=3&view=time-requests');
  const initial = h.render();
  initial.handleTabChange('working-hours');
  h.render();
  assert.equal(h.render().slideDirection, 'next');
  h.render().handleTabChange('shifts');
  h.render();
  assert.equal(h.render().slideDirection, 'prev');
  h.render().setIsTimeRequestDetailOpen(true);
  h.events.get('navigate-attendance-view')({ detail: 'request' });
  assert.equal(h.render().isTimeRequestDetailOpen, false);
  assert.equal(h.render().activeSubView, 'request');
  assert.equal(h.params().get('tab'), null);
  assert.equal(h.params().get('page'), '3');
  assert.equal(h.params().get('subTab'), 'summary');
  h.render().handleTabChange('shifts');
  h.render().handleSelectSubView('records');
  assert.equal(h.params().get('view'), null);
  assert.equal(h.params().get('tab'), 'shifts');
  h.render({ canCreateTimeRequest: false }).handleSelectSubView('request-for');
  assert.equal(h.notices.at(-1)[0], 'Access Denied');
  assert.equal(h.params().get('view'), null);
  h.window.location.search = '?view=time-requests';
  h.events.get('navigate-attendance-view')({ detail: '' });
  assert.equal(h.params().get('view'), 'time-requests');
  h.events.get('navigate-attendance-view')({ detail: { invalid: true } });
  assert.equal(h.params().get('view'), 'time-requests');
  h.unmount();
  assert.equal(h.events.size, 0);
});
function requestsHarness(overrides = {}) {
  const h = hooks();
  const calls = [];
  const rows = [{ id: 'pending', status: 'pending' }, { id: 'approved', status: 'approved' }];
  const services = Object.fromEntries(['approveTimeRequest', 'rejectTimeRequest', 'deleteTimeRequest'].map(name => [name, async args => calls.push([name, args])]));
  services.fetchTimeRequests = async args => { calls.push(['load', args]); return rows; };
  const exports = load('hooks/useAttendanceTimeRequests.ts', {
    react: h.react, '@/i18n/ui-text': text, '@/components/Toast': { toast() {} }, '../services/timeRequestService': services,
  });
  const options = {
    canViewAll: false, userBranchId: 'branch', myEmployee: null,
    isSuperAdmin: false, isAdmin: false, isLineManager: true,
    fetchData: async () => { calls.push(['attendance']); }, ...overrides,
  };
  return { ...exports, calls, services, render: () => h.render(() => exports.useAttendanceTimeRequests(options)) };
}
test('approval and creation role selection preserves all permission combinations', () => {
  const h = requestsHarness();
  for (const isSuperAdmin of [true, false]) for (const isAdmin of [true, false]) for (const isLineManager of [true, false]) {
    const expected = ['super_admin', 'admin', 'line_manager', 'supervisor'][[isSuperAdmin, isAdmin, isLineManager, true].findIndex(Boolean)];
    assert.equal(h.getTimeRequestApprovalRole({ isSuperAdmin, isAdmin, isLineManager }), expected);
    assert.equal(h.getTimeRequestCreationRole(isSuperAdmin, isAdmin), isSuperAdmin ? 'super_admin' : isAdmin ? 'admin' : 'hr_admin');
  }
});
test('request loading and mutations preserve scope, pending count and awaited refresh order', async () => {
  const h = requestsHarness();
  h.render();
  await Promise.resolve();
  assert.deepEqual(h.calls, [['load', { branchId: 'branch' }]]);
  assert.equal(h.render().pendingTimeRequestsCount, 1);
  assert.equal(h.render().timeRequestsLoading, false);
  h.calls.length = 0;
  await h.render().handleApproveTimeRequest({ id: 'pending' });
  assert.deepEqual(h.calls.map(([name]) => name), ['approveTimeRequest', 'load', 'attendance']);
  assert.equal(h.calls[0][1].actorRole, 'line_manager');
  assert.equal(h.calls[0][1].approverEmployeeId, 'system-admin');
  h.calls.length = 0;
  await h.render().handleRejectTimeRequest('pending', 'reason');
  assert.deepEqual(h.calls.map(([name]) => name), ['rejectTimeRequest', 'load']);
  assert.equal(h.calls[0][1].rejectionReason, 'reason');
  h.calls.length = 0;
  await h.render().handleSyncFromDevice();
  assert.deepEqual(h.calls.map(([name]) => name), ['attendance', 'load']);
  h.calls.length = 0;
  await h.render().handleDeleteTimeRequest('pending');
  assert.equal(h.render().timeRequests.length, 1);
  assert.equal(h.calls[0][1].actorRole, 'admin');
});
test('failed approval prevents refresh, delete stays optimistic, and all-branch load omits scope', async () => {
  const h = requestsHarness({ canViewAll: true, isSuperAdmin: true, myEmployee: { id: 'employee', display_name: 'Fictional Admin' } });
  h.render();
  await Promise.resolve();
  assert.deepEqual(h.calls[0], ['load', { branchId: undefined }]);
  h.services.approveTimeRequest = async () => { throw new Error('denied'); };
  h.calls.length = 0;
  await assert.rejects(h.render().handleApproveTimeRequest({ id: 'pending' }), /denied/);
  assert.equal(h.calls.length, 0);
  h.services.deleteTimeRequest = async args => { h.calls.push(['delete', args]); throw new Error('offline'); };
  await assert.rejects(h.render().handleDeleteTimeRequest('pending'), /offline/);
  assert.equal(h.render().timeRequests.length, 1);
  assert.equal(h.calls[0][1].actorRole, 'super_admin');
  assert.equal(h.calls[0][1].actorName, 'Fictional Admin');
});
test('page and its extracted modules have no nested conditional expressions or duplicate imports', () => {
  for (const file of ['page.tsx', 'hooks/useAttendancePageNavigation.ts', 'hooks/useAttendanceTimeRequests.ts', 'components/AttendancePageContent.tsx']) {
    const source = ts.createSourceFile(file, readFileSync(new URL(file, root), 'utf8'), ts.ScriptTarget.Latest, true);
    const imports = source.statements.filter(ts.isImportDeclaration).map(node => node.moduleSpecifier.text);
    assert.equal(imports.length, new Set(imports).size, file);
    function visit(node, inConditional = false) {
      assert.ok(!inConditional || !ts.isConditionalExpression(node), `${file}: nested conditional`);
      ts.forEachChild(node, child => visit(child, inConditional || ts.isConditionalExpression(node)));
    }
    visit(source);
  }
  assert.match(readFileSync(new URL('hooks/useAttendancePageNavigation.ts', root), 'utf8'), /Math\.max\(0, MAIN_TAB_ORDER\.indexOf/);
});
