import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const root = '../src/features/employees-hr/employees/';
function load(path, modules = {}, globals = {}) {
  const source = readFileSync(new URL(root + path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText;
  const exports = {};
  new Function('require', 'exports', ...Object.keys(globals), code)(name => {
    assert.ok(name in modules, `Unexpected dependency: ${name}`);
    return modules[name];
  }, exports, ...Object.values(globals));
  return exports;
}
const utils = load('components/overview/movements/movementDisplayUtils.ts');
const contractDates = load('utils/contractDateUtils.ts');
const employee = {
  id: 'employee-a', first_name: 'Employee', last_name: 'One', status: 'active',
  join_date: '2020-02-03', contract_effective_date: '2026-01-04', contract_end_date: '2026-12-31',
  basic_salary: 900, contract_rate: 800, contract_rate_after: 1000,
  contract_rate_currency: 'KHR', contract_rate_frequency: 'Daily',
  contract_rate_after_currency: 'USD', contract_rate_after_frequency: 'Weekly', payroll_structure: 'Net',
  division: 'Current division', department: 'Current department', position: 'Current position',
  reports_to: '11111111-1111-1111-1111-111111111111', line_manager: 'Legacy Manager',
};
const movement = (overrides = {}) => ({
  id: 'movement-a', employee_id: employee.id, title: 'Transfer', movement_type: 'transfer',
  effective_date: '2026-11-18', created_at: '2026-11-17T10:00:00Z',
  previous_values: {}, new_values: {}, ...overrides,
});

function reactHarness() {
  const slots = [];
  let cursor = 0;
  let pending = [];
  let result;
  let renderFn;
  const sameDeps = (a, b) => a && b && a.length === b.length && a.every((item, index) => Object.is(item, b[index]));
  const react = {
    memo: fn => fn,
    useState(initial) {
      const index = cursor++;
      if (!slots[index]) {
        slots[index] = { value: typeof initial === 'function' ? initial() : initial };
        slots[index].set = value => { slots[index].value = typeof value === 'function' ? value(slots[index].value) : value; };
      }
      return [slots[index].value, slots[index].set];
    },
    useRef(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback(fn, deps) {
      const index = cursor++;
      if (!sameDeps(slots[index]?.deps, deps)) slots[index] = { fn, deps };
      return slots[index].fn;
    },
    useEffect(fn, deps) {
      const index = cursor++;
      if (!sameDeps(slots[index]?.deps, deps)) {
        const previous = slots[index];
        const slot = { deps };
        slots[index] = slot;
        pending.push(() => { previous?.cleanup?.(); slot.cleanup = fn(); });
      }
    },
  };
  const render = () => {
    cursor = 0;
    result = renderFn();
    const effects = pending;
    pending = [];
    effects.forEach(fn => fn());
    return result;
  };
  return {
    react, render,
    mount(fn) { renderFn = fn; return render(); },
    get value() { return result; },
    async settle() {
      for (let i = 0; i < 4; i++) {
        await new Promise(resolve => setImmediate(resolve));
        render();
      }
      return result;
    },
    cleanup() { slots.forEach(slot => slot?.cleanup?.()); },
  };
}

function clock() {
  const timers = new Map();
  let nextId = 0;
  const globals = {
    setTimeout(fn, delay) { timers.set(++nextId, { fn, delay, repeat: false }); return nextId; },
    clearTimeout(id) { timers.delete(id); },
    setInterval(fn, delay) { timers.set(++nextId, { fn, delay, repeat: true }); return nextId; },
    clearInterval(id) { timers.delete(id); },
  };
  return {
    globals, timers,
    runTimeouts() {
      for (const [id, timer] of [...timers]) if (!timer.repeat) { timers.delete(id); timer.fn(); }
    },
    tick() { for (const timer of [...timers.values()]) if (timer.repeat) { assert.equal(timer.delay, 60_000); timer.fn(); } },
  };
}
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

function mountProfile() {
  const h = reactHarness();
  const time = clock();
  const window = new EventTarget();
  const document = new EventTarget();
  document.visibilityState = 'visible';
  let server = structuredClone(employee);
  let id = employee.id;
  let nextGate;
  let fail = false;
  let active = 0;
  let maximumActive = 0;
  const calls = [];
  const relationCalls = [];
  const saves = [];
  const toasts = [];
  const modules = {
    react: h.react,
    '@/i18n/ui-text': { uiText: value => value },
    '@/shared/lib/apiClient': { api: { get: async url => {
      if (!/^\/employees\//.test(url)) return [];
      calls.push(url);
      const snapshot = structuredClone(server);
      const gate = nextGate;
      nextGate = undefined;
      active++;
      maximumActive = Math.max(maximumActive, active);
      try {
        if (gate) await gate.promise;
        if (fail) throw new Error('offline');
        return snapshot;
      } finally { active--; }
    } } },
    '@/components/Toast': { toast: (...args) => toasts.push(args) },
    '@/lib/s3-storage': { uploadMediaToS3: async () => ({ url: 'mock-avatar' }) },
    '@/features/auth': {
      usePermissions: () => ({ isAdmin: true, canEdit: true, canViewSalary: true }),
      useAuth: () => ({ user: { id: 'user' } }),
    },
    './saveEmployeeProfile': { executeSaveEmployeeProfile: async params => saves.push(params) },
    './employeeProfileLoader': { loadEmployeeRelations: async (empId, emp) => {
      relationCalls.push({ empId, emp });
      return { manager: { id: emp.reports_to, first_name: 'Resolved', last_name: 'Manager' }, reports: [{ id: 'report' }] };
    } },
    '@/features/employees-hr/employees/services/employeeService': { updateEmployee: async () => ({}) },
  };
  const { useEmployeeProfile } = load('hooks/useEmployeeProfile.ts', modules, { window, document, ...time.globals });
  h.mount(() => useEmployeeProfile(id));
  return Object.assign(h, {
    time, window, document, calls, relationCalls, saves, toasts,
    setServer(value) { server = { ...server, ...value }; },
    navigate(value) { id = value; server = { ...server, id }; h.render(); },
    gate() { nextGate = deferred(); return nextGate; },
    fail(value) { fail = value; },
    getMaximumActive() { return maximumActive; },
    event(empId = id) { window.dispatchEvent(new CustomEvent('employee-movement-created', { detail: { employee_id: empId } })); },
    async refresh() { this.event(); time.runTimeouts(); await h.settle(); },
  });
}

test('profile refresh is scoped, coalesced, stable, and preserves dirty fields while rebasing saved values', async () => {
  const h = mountProfile();
  try {
    await h.settle();
    const callback = h.value.loadEmployee;
    const saved = h.value.employee;
    h.value.setEditing(true);
    h.value.setForm(prev => ({ ...prev, email: 'draft@example.test' }));
    h.render();
    h.event('someone-else');
    h.time.runTimeouts();
    await h.settle();
    assert.equal(h.calls.length, 1);
    const gate = h.gate();
    h.setServer({ basic_salary: 1200, department: 'New department', reports_to: '22222222-2222-2222-2222-222222222222' });
    h.event(); h.event(); h.event();
    h.window.dispatchEvent(new Event('focus'));
    h.time.runTimeouts();
    await h.settle();
    assert.equal(h.value.employee, saved);
    assert.equal(h.value.loading, false);
    h.value.setForm(prev => ({ ...prev, phone: 'draft phone' }));
    gate.resolve();
    await h.settle();
    assert.equal(h.calls.length, 2);
    assert.equal(h.value.loadEmployee, callback);
    assert.equal(h.value.employee.basic_salary, 1200);
    assert.equal(h.value.employee.join_date, employee.join_date);
    assert.equal(h.value.manager.id, '22222222-2222-2222-2222-222222222222');
    assert.equal(h.relationCalls.length, 2);
    assert.equal(h.value.form.email, 'draft@example.test');
    assert.equal(h.value.form.phone, 'draft phone');
    assert.equal(h.value.form.department, 'New department');
    assert.equal(h.value.form.basic_salary, 1200);
    await h.value.saveChanges();
    assert.equal(h.saves[0].form.department, 'New department');
    assert.equal(h.saves[0].form.email, 'draft@example.test');
  } finally { h.cleanup(); }
});

test('overlapping draft conflicts block stale saves across repeated refreshes; cancel reloads the authoritative form', async () => {
  const h = mountProfile();
  try {
    await h.settle();
    h.value.setEditing(true);
    h.value.setForm(prev => ({ ...prev, department: 'My draft' }));
    h.setServer({ department: 'Server department' });
    await h.refresh();
    await h.refresh();
    assert.equal(h.value.form.department, 'My draft');
    assert.equal(h.value.employee.department, 'Server department');
    await h.value.saveChanges();
    assert.equal(h.saves.length, 0);
    assert.equal(h.toasts.at(-1)[2], 'warning');
    h.value.setEditing(false);
    h.value.setEditing(true);
    h.render();
    assert.equal(h.value.form.department, 'Server department');
    await h.value.saveChanges();
    assert.equal(h.saves.length, 1);
  } finally { h.cleanup(); }
});

test('visible refresh interval and focus are bounded, mutations during a request queue once, and cleanup removes all listeners', async () => {
  const h = mountProfile();
  await h.settle();
  h.document.visibilityState = 'hidden';
  h.document.dispatchEvent(new Event('visibilitychange'));
  h.window.dispatchEvent(new Event('focus'));
  h.time.tick(); h.time.runTimeouts();
  await h.settle();
  assert.equal(h.calls.length, 1);
  assert.equal(h.time.timers.size, 0);
  h.document.visibilityState = 'visible';
  h.document.dispatchEvent(new Event('visibilitychange'));
  h.window.dispatchEvent(new Event('focus'));
  h.time.runTimeouts();
  await h.settle();
  assert.equal(h.calls.length, 2);
  const gate = h.gate();
  h.time.tick(); h.time.runTimeouts();
  await h.settle();
  h.setServer({ basic_salary: 1400 });
  h.event(); h.event(); h.event();
  h.time.tick(); h.time.runTimeouts();
  assert.equal(h.calls.length, 3);
  gate.resolve();
  await h.settle();
  h.time.runTimeouts();
  await h.settle();
  assert.equal(h.calls.length, 4);
  assert.equal(h.getMaximumActive(), 1);
  assert.equal(h.value.employee.basic_salary, 1400);
  h.cleanup();
  assert.equal(h.time.timers.size, 0);
  h.event(); h.window.dispatchEvent(new Event('focus'));
  h.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(h.time.timers.size, 0);
});

test('request IDs discard previous employee responses and unmounted background responses', async () => {
  const h = mountProfile();
  await h.settle();
  const firstGate = h.gate();
  h.event(); h.time.runTimeouts();
  await h.settle();
  h.navigate('employee-b');
  await h.settle();
  assert.equal(h.value.employee.id, 'employee-b');
  firstGate.resolve();
  await h.settle();
  assert.equal(h.value.employee.id, 'employee-b');
  const before = h.value.employee;
  const lastGate = h.gate();
  h.setServer({ basic_salary: 9999 });
  h.event(); h.time.runTimeouts();
  await h.settle();
  h.cleanup();
  lastGate.resolve();
  await h.settle();
  assert.equal(h.value.employee, before);
});

test('transient employee fetch failures keep the confirmed profile and active draft', async () => {
  const h = mountProfile();
  try {
    await h.settle();
    const before = h.value.employee;
    const manager = h.value.manager;
    h.value.setEditing(true);
    h.value.setForm(prev => ({ ...prev, email: 'unsaved@example.test' }));
    h.fail(true);
    await h.refresh();
    assert.equal(h.value.employee, before);
    assert.equal(h.value.manager, manager);
    assert.equal(h.value.form.email, 'unsaved@example.test');
    assert.equal(h.value.loading, false);
    assert.equal(h.toasts.length, 0);
  } finally { h.cleanup(); }
});

test('Current means applied and effective on the Cambodia business date, not newest or legacy', () => {
  const beforeMidnight = new Date('2026-11-17T16:59:59Z');
  const midnight = new Date('2026-11-17T17:00:00Z');
  const applied = movement({ application_status: 'applied' });
  assert.equal(utils.isMovementCurrentEligible(applied, beforeMidnight), false);
  assert.equal(utils.isMovementCurrentEligible(applied, midnight), true);
  for (const status of ['pending', 'blocked', null, undefined]) {
    assert.equal(utils.isMovementCurrentEligible({ ...applied, application_status: status }, midnight), false);
  }
  assert.equal(utils.isMovementCurrentEligible({ ...applied, effective_date: '' }, midnight), false);
  assert.equal(utils.isMovementCurrentEligible({ ...applied, effective_date: 'bad date' }, midnight), false);
  assert.equal(utils.isMovementCurrentEligible({ ...applied, effective_date: '2026-02-30' }, midnight), false);
  assert.equal(utils.isMovementCurrentEligible({ ...applied, effective_date: '2026-11-17T17:00:00Z' }, beforeMidnight), false);
  const rows = [applied, movement({ id: 'future', effective_date: '2026-12-01', application_status: 'applied' }),
    movement({ id: 'blocked', application_status: 'blocked' }), movement({ id: 'legacy' })];
  assert.equal(utils.currentMovementId(rows, midnight), applied.id);
  assert.equal(utils.currentMovementId(rows.slice(1), midnight), undefined);
});

test('Join rows retain the exact stored snapshot; a missing Join uses only its known original date', () => {
  const snapshot = Object.freeze({ department: 'Original department', salary: 0 });
  const join = Object.freeze(movement({ id: 'original-join', title: 'Join', effective_date: '2020-02-03', new_values: snapshot }));
  const result = utils.withOriginalJoin([join], employee);
  assert.equal(result[0], join);
  assert.equal(result[0].new_values, snapshot);
  assert.equal(result.length, 1);
  const synthetic = utils.withOriginalJoin([], employee)[0];
  assert.equal(synthetic.effective_date, employee.join_date);
  assert.deepEqual(synthetic.new_values, {});
  assert.equal(utils.buildInitialEmploymentRecord({ ...employee, join_date: null, start_date: null }).length, 0);
  const values = utils.resolveMovementDisplayValues(join, employee);
  assert.equal(values.department, 'Original department');
  assert.equal(values.rawSalary, 0);
  assert.equal(values.rawSalaryAfter, null);
  assert.equal(values.designation, '-');
  assert.equal(values.contractTypeStr, '-');
});

const jsx = (type, props) => ({ type, props });
const text = node => Array.isArray(node) ? node.map(text).join(' ').replace(/\s+/g, ' ') : node && typeof node === 'object' ? text(node.props?.children) : node == null || typeof node === 'boolean' ? '' : String(node);
const find = (node, predicate) => {
  if (Array.isArray(node)) return node.flatMap(item => find(item, predicate));
  if (!node || typeof node !== 'object') return [];
  return [...(predicate(node) ? [node] : []), ...find(node.props?.children, predicate)];
};
function component(path, name, props) {
  const h = reactHarness();
  const modules = {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/hooks/useUiText': { useUiText: () => value => value },
    '@/i18n/locale': { getUiLocale: () => 'en-US' },
    '@/shared/lib/employeeName': { formatKhmerFullName: manager => `${manager.first_name} ${manager.last_name}` },
    '../../../dateUtils': { formatDMY: utils.formatDMY },
    '../../../orgUnitUtils': { cleanOrgUnitName: value => value },
    './movementDisplayUtils': utils,
    '../../overview/movements/movementDisplayUtils': utils,
    '../../../utils/contractDateUtils': contractDates,
  };
  const loaded = load(path, modules);
  h.mount(() => loaded[name](props));
  return h;
}

test('Joining displays only saved pay/metadata, org, original join date and resolved manager, with visibility toggles intact', () => {
  const h = component('components/profile/joining/JoiningMainInfoSection.tsx', 'JoiningMainInfoSection', {
    employee, manager: { id: employee.reports_to, first_name: 'Resolved', last_name: 'Manager' },
  });
  assert.match(text(h.value), /\*\*\*\*\*/);
  for (const button of find(h.value, item => item.type === 'button')) button.props.onClick();
  h.render();
  const rendered = text(h.value);
  for (const expected of ['KHR 900', 'KHR 800', 'USD 1000', 'Daily', 'Weekly', 'Net', 'Current department', 'Current position', '03/02/2020', '04/01/2026', 'Resolved Manager']) {
    assert.ok(rendered.includes(expected), expected);
  }
  assert.doesNotMatch(rendered, /Monthly|Gross|Legacy Manager/);
  const legacy = component('components/profile/joining/JoiningMainInfoSection.tsx', 'JoiningMainInfoSection', { employee, manager: { id: 'wrong-id' } });
  assert.match(text(legacy.value), /Legacy Manager/);
  const rawId = component('components/profile/joining/JoiningMainInfoSection.tsx', 'JoiningMainInfoSection', { employee: { ...employee, line_manager: employee.reports_to } });
  assert.ok(!text(rawId.value).includes(employee.reports_to));
});

test('Joining Info shows the original joining snapshot after a change status rewrote the employee row', () => {
  // The employee row now holds the values pushed by the applied change status.
  const promoted = {
    ...employee,
    department: 'New department', position: 'New position', division: 'New division',
    basic_salary: 2500, contract_rate: 2500, contract_type: '2-YEAR FDC', employment_type: 'PART-TIME',
    employee_level: 'Director', line_manager: 'New Manager',
  };
  // The Join record kept what the employee actually joined with.
  const joiningSnapshot = {
    department: 'Joined department', position: 'Joined position', division: 'Joined division',
    site: 'Joined site', bu_full_name: 'Joined BU', employee_level: 'Junior',
    employment_type: 'PROBATION', line_manager: 'Joined Manager', head_of_department: 'Joined Head',
    contract_type: '1-YEAR FDC', contract_effective_date: '2020-02-03', contract_end_date: '2021-02-02',
    basic_salary: 400, contract_rate: 400, contract_rate_currency: 'USD',
    contract_rate_frequency: 'Monthly', payroll_structure: 'Gross', contract_rate_after: 500,
  };
  const h = component('components/profile/joining/JoiningMainInfoSection.tsx', 'JoiningMainInfoSection', {
    employee: promoted,
    joiningSnapshot,
  });
  for (const button of find(h.value, item => item.type === 'button')) button.props.onClick();
  h.render();
  const rendered = text(h.value);
  for (const expected of [
    'Joined department', 'Joined position', 'Joined division', 'Joined site', 'Joined BU',
    'Junior', 'Joined Manager', 'Joined Head', '1-YEAR FDC', 'PROBATION', 'Gross',
    'USD 400', '500', '02/02/2021',
  ]) {
    assert.ok(rendered.includes(expected), expected);
  }
  for (const stale of ['New department', 'New position', 'New division', 'New Manager', '2-YEAR FDC', 'PART-TIME', '2500']) {
    assert.ok(!rendered.includes(stale), `joining info must not show current value: ${stale}`);
  }
});

test('Joining Info follows the latest applied change status, falling back to the Join record', () => {
  const source = readFileSync(new URL('../src/features/employees-hr/employees/components/profile/JoiningInfoTab.tsx', import.meta.url), 'utf8');
  assert.match(source, /fetchMovementsByEmployeeId/);
  // Applied movements are filtered and sorted newest-first; the newest one supplies the values.
  assert.match(source, /application_status === "applied"/);
  assert.match(source, /const source = applied\[0\] \?\? records\.find\(isJoin\)/);
  assert.match(source, /joiningSnapshot=\{joiningSnapshot\}/);
  // The Join record is still excluded from the "latest change" candidates.
  assert.match(source, /const isJoin = \(record: \{ title\?: string \| null \}\)/);
});

test('movement timeline refetches scoped events and profile refreshes without enriching Join or selecting a future Current row', async () => {
  const h = reactHarness();
  const time = clock();
  const window = new EventTarget();
  const card = () => {};
  const join = movement({ id: 'saved-join', title: 'Join', effective_date: '2020-02-03', new_values: { department: 'Original department' } });
  const applied = movement({ id: 'applied', effective_date: '2020-03-01', application_status: 'applied' });
  let rows = [join, applied, movement({ id: 'future', effective_date: '2999-01-01', application_status: 'pending' })];
  let propsEmployee = employee;
  let calls = 0;
  let gate;
  const { MovementInfoCard } = load('components/overview/MovementInfoCard.tsx', {
    react: h.react, 'react/jsx-runtime': { jsx, jsxs: jsx },
    '@/hooks/useUiText': { useUiText: () => value => value },
    '@/features/employees-hr/status-changes/services/movementService': { fetchMovementsByEmployeeId: async () => {
      calls++;
      const snapshot = rows;
      const waiting = gate;
      gate = undefined;
      if (waiting) await waiting.promise;
      return snapshot;
    } },
    './movements/EmployeeMovementCard': { EmployeeMovementCard: card },
    './movements/EmployeeMovementAttachmentSection': { EmployeeMovementAttachmentSection: () => {} },
    './movements/movementDisplayUtils': utils,
  }, { window, ...time.globals });
  h.mount(() => MovementInfoCard({ employee: propsEmployee }));
  try {
    await h.settle();
    const cards = () => find(h.value, node => node.type === card);
    assert.equal(calls, 1);
    assert.equal(cards().find(node => node.props.movement.id === 'saved-join').props.movement, join);
    assert.deepEqual(cards().filter(node => node.props.isCurrent).map(node => node.props.movement.id), ['applied']);
    window.dispatchEvent(new CustomEvent('employee-movement-created', { detail: { employee_id: 'other' } }));
    time.runTimeouts();
    await h.settle();
    assert.equal(calls, 1);
    const pending = deferred();
    gate = pending;
    propsEmployee = { ...employee, department: 'Latest department' };
    h.render();
    window.dispatchEvent(new CustomEvent('employee-movement-created', { detail: { employee_id: employee.id } }));
    time.runTimeouts();
    await h.settle();
    assert.equal(calls, 2);
    assert.equal(cards().length, 3);
    rows = [join, applied, movement({ id: 'worker-applied', effective_date: '2020-04-01', application_status: 'applied' })];
    window.dispatchEvent(new CustomEvent('employee-movement-created', { detail: { employee_id: employee.id } }));
    time.runTimeouts();
    assert.equal(calls, 2);
    pending.resolve();
    await h.settle();
    time.runTimeouts();
    await h.settle();
    assert.equal(calls, 3);
    assert.deepEqual(cards().filter(node => node.props.isCurrent).map(node => node.props.movement.id), ['worker-applied']);
    assert.deepEqual(join.new_values, { department: 'Original department' });
  } finally { h.cleanup(); }
  assert.equal(time.timers.size, 0);
});

test('historical card never borrows current org/pay, fabricates default salary or marks pending/blocked/legacy Current', () => {
  const renderCard = m => component('components/overview/movements/EmployeeMovementCard.tsx', 'EmployeeMovementCard', { movement: m, employee, isCurrent: true }).value;
  const join = movement({ title: 'Join', effective_date: '2020-02-03', new_values: { salary: 0, contract_type: '1-Year FDC', contract_start_date: '2020-02-03' } });
  const rendered = text(renderCard(join));
  assert.match(rendered, /0\.00/);
  assert.doesNotMatch(rendered, /100\.00|900|1,000|Current division|Current department|Legacy Manager|02-02-2021/);
  assert.match(rendered, /Legacy \(application unverified\)/);
  for (const [status, label] of [['pending', 'Pending'], ['blocked', 'Blocked'], [null, 'Legacy (application unverified)']]) {
    const content = text(renderCard(movement({ effective_date: '2020-01-01', application_status: status })));
    assert.ok(content.includes(label));
    assert.doesNotMatch(content, /Current/);
  }
  assert.doesNotMatch(text(renderCard(movement({ application_status: 'applied', effective_date: '2999-01-01' }))), /Current/);
  assert.match(text(renderCard(utils.buildInitialEmploymentRecord(employee)[0])), /Original joining details unavailable/);
});
