import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const servicePath = 'features/employees-hr/status-changes/services/';
const editPath = 'features/employees-hr/employees/components/overview/movements/';
const formPath = 'features/employees-hr/employees/components/change-status/';
const id = '11111111-1111-4111-8111-111111111111';
const employee = {
  id: 'employee', first_name: 'Test', last_name: 'Employee', branch_id: 'branch-a',
  default_work_location_id: 'site-a', department: 'Original', position: 'Staff', role: 'Staff',
  basic_salary: 100, contract_rate: 100, contract_rate_after: 120,
  contract_rate_currency: 'USD', contract_rate_frequency: 'Monthly',
  contract_rate_after_currency: 'USD', contract_rate_after_frequency: 'Monthly',
  contract_type: 'FDC', contract_effective_date: '2026-01-01', contract_end_date: '2026-12-31',
  payroll_structure: 'Gross', rate_items: [{ name: 'Travel', amount: 10 }],
  join_date: '2020-01-01', start_date: '2020-01-01', updated_at: '2026-11-01T00:00:00.000Z',
};
const movement = {
  id, employee_id: employee.id, title: 'Promotion', movement_type: 'promote', effective_date: '2026-12-01',
  new_values: { department: 'Scheduled', new_salary: 200, contract_rate_after: null, contract_end_date: null, rate_items: [] },
  previous_values: {}, remarks: '', application_status: 'pending', updated_at: '2026-11-02T00:00:00.000Z', created_at: '2026-11-01',
};

function setup({ failure, uploadFailure, saved = movement } = {}) {
  const requests = [], events = [], cache = new Map(), unexpectedReads = [];
  const api = Object.fromEntries(['post', 'put', 'get', 'delete'].map(method => [method, async (path, body) => {
    requests.push({ method, path, body });
    if (failure) throw new Error(failure);
    return saved;
  }]));
  const stubs = {
    '@/shared/lib/apiClient': { api, ApiClientError: class extends Error {} },
    '@/lib/s3-storage': { uploadFileToS3: async () => { if (uploadFailure) throw new Error(uploadFailure); return { url: 'https://files.test/document.pdf' }; } },
    '@/shared/api/recordTable': { recordTable: () => { unexpectedReads.push('recordTable'); throw new Error('Unexpected generic mutation/read'); } },
    '@/shared/api/recordLookups': { asResult: async p => ({ data: await p, error: null }) },
    '@/features/employees-hr/status-changes/settings/useChangeStatusTypes': { getStoredChangeStatusTypes: () => [] },
    './movementStorage': { getStoredLocalMovements: () => [], deleteLocalMovement: () => {}, saveLocalMovement: () => {}, deleteLocalMovements: () => {} },
    '../../settings/useEmployeeRateItems': { useEmployeeRateItems: () => ({}) },
    react: {},
  };
  function load(path) {
    path = resolve(src, path);
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('exports', 'require', 'window', 'CustomEvent', compiled)(exports, name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('@/')) return load(name.slice(2) + '.ts');
      if (name.startsWith('.')) return load(resolve(dirname(path), name + '.ts'));
      throw new Error(`Unexpected dependency ${name}`);
    }, { dispatchEvent: event => events.push(event) }, class { constructor(type, init) { this.type = type; this.detail = init?.detail; } });
    return exports;
  }
  return { load, requests, events, unexpectedReads };
}

const form = overrides => ({ employee_id: employee.id, movement_type: 'transfer', effective_date: '2026-12-01', remarks: '', ...overrides });

test('canonical mappings include standalone salary, salary type, currencies, supervisor and reference IDs', () => {
  const { load } = setup();
  const { buildMovementChanges } = load(servicePath + 'movementPayloadBuilder.ts');
  const { employeeUpdates: delta } = buildMovementChanges(form({
    movement_type: 'salary_adjustment', new_salary: 0, salary_type: 'Net', currency: 'KHR', salary_freq: 'Hourly',
    salary_after: 0, salary_after_currency: 'KHR', salary_after_freq: 'Daily',
    target_reports_to: 'manager-b', supervisor: 'Selected Manager', target_branch_id: 'branch-b',
    bu_full_name: 'Business B', target_work_location_id: 'site-b', site: 'Site B',
    department: '', employee_level: '', rate_items: [], contract_end_date: null,
    contract_start_date: '2027-01-01', join_date: '2099-01-01', start_date: '2099-01-01',
  }), employee);
  assert.equal(delta.basic_salary, 0);
  assert.equal(delta.contract_rate, 0);
  assert.equal(delta.payroll_structure, 'Net');
  assert.equal(delta.contract_rate_currency, 'KHR');
  assert.equal(delta.contract_rate_frequency, 'Hourly');
  assert.equal(delta.contract_rate_after, 0);
  assert.equal(delta.contract_rate_after_currency, 'KHR');
  assert.equal(delta.contract_rate_after_frequency, 'Daily');
  assert.equal(delta.reports_to, 'manager-b');
  assert.equal(delta.line_manager, 'Selected Manager');
  assert.equal(delta.branch_id, 'branch-b');
  assert.equal(delta.default_work_location_id, 'site-b');
  assert.equal(delta.department, null);
  assert.equal(delta.contract_end_date, null);
  assert.deepEqual(delta.rate_items, []);
  assert.equal(delta.contract_effective_date, '2027-01-01');
  assert.ok(!('join_date' in delta) && !('start_date' in delta) && !('salary_type' in delta));
});

test('unchanged prefilled pay and organization are omitted; clears and UDC end date remain intentional', () => {
  const { buildMovementChanges } = setup().load(servicePath + 'movementPayloadBuilder.ts');
  assert.deepEqual(buildMovementChanges(form({ salary: 100, salary_after: 120, salary_type: 'Gross',
    salary_freq: 'Monthly', currency: 'USD', department: 'Original', rate_items: employee.rate_items }), employee).employeeUpdates, {});
  const result = buildMovementChanges(form({ contract_type: 'PERMANENT (UDC)', salary: null }), employee);
  assert.equal(result.employeeUpdates.contract_end_date, null);
  assert.equal(result.employeeUpdates.basic_salary, null);
  assert.equal(result.employeeUpdates.contract_rate, null);
  assert.throws(() => buildMovementChanges(form({ salary: NaN }), employee), /Invalid numeric/);
});

test('create uses one movement POST, server row and scoped full-row notification; no actor or employee request', async () => {
  const { load, requests, events } = setup();
  const saved = await load(servicePath + 'movementService.ts').recordEmployeeMovement({
    employee, form: form({ department: 'New' }), currentUser: { id: 'untrusted-actor', displayName: 'Actor' },
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, '/hr/movements');
  assert.deepEqual(requests[0].body.employee_changes, { department: 'New' });
  assert.ok(!('employee_updated_at' in requests[0].body) && !('created_by' in requests[0].body) && !('created_by_name' in requests[0].body));
  assert.equal(saved, movement);
  assert.equal(events.length, 1);
  assert.equal(events[0].detail, saved);
});

test('history-only import preserves its snapshot without changing current employee fields', async () => {
  const { load, requests } = setup();
  await load(servicePath + 'movementService.ts').recordEmployeeMovement({
    employee, form: form({ department: 'Historical' }), applyToEmployee: false,
  });
  assert.deepEqual(requests[0].body.employee_changes, {});
  assert.equal(requests[0].body.new_values.department, 'Historical');
});

test('POST/PUT and upload errors propagate without fabricated IDs, notifications or secondary writes', async () => {
  for (const mode of ['create', 'edit']) {
    for (const upload of [false, true]) {
      const { load, requests, events } = setup(upload ? { uploadFailure: 'Upload denied' } : { failure: 'Atomic save denied' });
      const edit = load(editPath + 'editMovementService.ts');
      const file = upload ? { name: 'test.pdf' } : null;
      const action = mode === 'create'
        ? load(servicePath + 'movementService.ts').recordEmployeeMovement({ employee, form: form({ document_file: file }) })
        : edit.saveMovementInfo(employee, movement, { ...edit.movementEditBaseline(employee, movement), file, dirtyFields: [] });
      await assert.rejects(action, upload ? /Upload denied/ : /Atomic save denied/);
      assert.equal(requests.length, upload ? 0 : 1);
      assert.equal(events.length, 0);
    }
  }
});

test('managed edit uses movement baseline rather than current employee, requires version, preserves pending delta', async () => {
  const { load, requests, events } = setup();
  const edit = load(editPath + 'editMovementService.ts');
  const baseline = edit.movementEditBaseline(employee, movement);
  assert.equal(baseline.salaryAfter, null);
  assert.equal(baseline.contractEndDate, '');
  assert.deepEqual(baseline.rateItems, []);
  await edit.saveMovementInfo(employee, movement, { ...baseline, department: 'Corrected', dirtyFields: ['department'] });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'put');
  assert.equal(requests[0].body.expected_updated_at, movement.updated_at);
  assert.ok(!('employee_id' in requests[0].body));
  assert.deepEqual(requests[0].body.employee_changes, { department: 'Corrected' });
  assert.equal(requests[0].body.new_values.new_salary, 200);
  assert.equal(events[0].detail, movement);
  await assert.rejects(edit.saveMovementInfo(employee, { ...movement, updated_at: undefined }, baseline), /version/);
  assert.equal(requests.length, 1);
});

test('edit full prefill with changed current employee does not re-send pay; clear values are supported', async () => {
  const { load, requests } = setup();
  const edit = load(editPath + 'editMovementService.ts');
  const baseline = edit.movementEditBaseline(employee, movement);
  await edit.saveMovementInfo(employee, movement, { ...baseline, salary: 0, supervisor: '', supervisorId: null, rateItems: [] });
  assert.deepEqual(requests[0].body.employee_changes, { basic_salary: 0, contract_rate: 0 });
  await edit.saveMovementInfo(employee, movement, { ...baseline, salary: null, salaryType: 'Net', salaryAfterCurrency: 'KHR', salaryAfterFreq: 'Weekly' });
  assert.deepEqual(requests[1].body.employee_changes, { basic_salary: null, contract_rate: null, payroll_structure: 'Net', contract_rate_after_currency: 'KHR', contract_rate_after_frequency: 'Weekly' });
});

test('legacy edits and Join snapshots are history-only, without employee changes or synthetic values', async () => {
  const { load, requests } = setup({ saved: { ...movement, application_status: null } });
  const edit = load(editPath + 'editMovementService.ts');
  const legacy = { ...movement, application_status: null };
  await edit.saveMovementInfo(employee, legacy, { ...edit.movementEditBaseline(employee, legacy), department: 'History correction' });
  assert.ok(!('employee_changes' in requests[0].body));
  const joining = { id: 'new', first_name: 'Known', last_name: 'Only', join_date: '2026-01-01' };
  await load(servicePath + 'movementDbSync.ts').recordInitialJoiningMovement(joining, 'Do not send');
  assert.ok(!('employee_changes' in requests[1].body));
  // The joining date is not a movement-tracked column, so it must be stored explicitly or the
  // Join record loses every detail the employee movement view shows.
  assert.deepEqual(requests[1].body.new_values, { join_date: '2026-01-01' });
  assert.equal(requests[1].body.title, 'Join');
  await assert.rejects(load(servicePath + 'movementDbSync.ts').recordInitialJoiningMovement({ id: 'missing' }), /known joining date/);
});

test('editing a Join record submits corrections so the server can update the employee joining info', async () => {
  const join = { ...movement, title: 'Join', movement_type: 'change_contract', application_status: null, new_values: { join_date: '2026-01-01' } };
  const { load, requests } = setup({ saved: join });
  const edit = load(editPath + 'editMovementService.ts');
  const baseline = edit.movementEditBaseline(employee, join);
  await edit.saveMovementInfo(employee, join, {
    ...baseline, department: 'Correct dept', position: 'Correct role', effectiveDate: '2026-01-02',
    dirtyFields: ['department', 'position', 'effectiveDate'],
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'put');
  // The Join record keeps its identity; the server decides whether the employee row follows.
  assert.equal(requests[0].body.title, 'Join');
  assert.equal(requests[0].body.movement_type, 'change_contract');
  // Position and role stay in sync, the same way the employee form writes them.
  assert.deepEqual(requests[0].body.employee_changes, { department: 'Correct dept', position: 'Correct role', role: 'Correct role' });
  assert.equal(requests[0].body.effective_date, '2026-01-02');
  assert.equal(requests[0].body.new_values.department, 'Correct dept');
});

test('ordinary title-only create sends an empty delta; pending/applied/blocked/history messages are distinct', async () => {
  const { load, requests } = setup();
  await load(servicePath + 'movementService.ts').recordEmployeeMovement({ employee, form: form({ title: 'Title only' }) });
  assert.deepEqual(requests[0].body.employee_changes, {});
  const { movementSaveMessage } = load(servicePath + 'movementDbSync.ts');
  assert.match(movementSaveMessage(movement), /scheduled.*effective date/);
  assert.match(movementSaveMessage({ ...movement, application_status: 'applied' }), /applied.*updated/);
  assert.match(movementSaveMessage({ ...movement, application_status: 'blocked', application_error: 'Conflict' }), /blocked: Conflict/);
  assert.match(movementSaveMessage({ ...movement, application_status: null }), /history.*No employee details were repaired/);
  for (const hook of [formPath + 'useChangeStatusForm.ts', editPath + 'useEditMovementForm.ts']) {
    const source = readFileSync(resolve(src, hook), 'utf8');
    assert.match(source, /movementSaveMessage\(/);
    assert.match(source, /Ref\.current\) return/);
    assert.match(source, /toast\(appUiText\("Error"\), message, "error"\)/);
  }
});

test('current contract prefill reads only the employee, not future movement history', async () => {
  const { load, requests, unexpectedReads } = setup({ saved: employee });
  const current = await load(servicePath + 'movementService.ts').fetchLatestContractForEmployee(employee.id);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, '/employees/employee');
  assert.deepEqual(unexpectedReads, []);
  assert.equal(current.startDate, '2026-01-01');
  assert.equal(current.endDate, '2026-12-31');
  assert.equal(current.movementId, null);
});

test('delete sends available expected version and scoped reload notification', async () => {
  const { load, requests, events } = setup();
  await load(servicePath + 'movementService.ts').deleteMovement(id);
  assert.equal(requests[1].method, 'delete');
  assert.match(requests[1].path, /expected_updated_at=2026-11-02T00%3A00%3A00.000Z/);
  assert.deepEqual(events[0].detail, { employee_id: employee.id });
});

test('dirty field tracking ignores prefill and reverted inputs; submit resolves selected IDs and rejects ambiguous names', async () => {
  const { load, requests } = setup();
  const { trackMovementFields, changedMovementFields } = load(formPath + 'useChangeStatusFields.ts');
  const fields = { department: 'Original', setDepartment: value => { fields.department = value; } };
  const baseline = new Map();
  trackMovementFields(fields, baseline).setDepartment('Changed');
  assert.deepEqual(changedMovementFields(fields, baseline), ['department']);
  trackMovementFields(fields, baseline).setDepartment('Original');
  assert.deepEqual(changedMovementFields(fields, baseline), []);
  const { submitChangeStatus, resolveMovementOption } = load(formPath + 'changeStatusSubmit.ts');
  const options = [{ id: 'one', name: 'Same' }, { id: 'two', name: 'Same' }];
  assert.throws(() => resolveMovementOption('Same', options, 'business unit'), /unambiguous/);
  assert.equal(resolveMovementOption('two', options, 'business unit').id, 'two');
  await submitChangeStatus({
    selectedEmployee: employee, statusType: 'Department Transfer', effectiveDate: '2026-12-01',
    bu: 'branch-b', site: 'site-b', department: 'New', supervisor: 'Chosen', supervisorId: 'manager',
    salary: '999', salaryType: 'Net', rateItems: [{ name: 'Injected', amount: 999 }],
    remark: '', allBuOptions: [{ id: 'branch-b', name: 'Branch B' }],
    dbWorkLocations: [{ id: 'site-b', name: 'Same site label', branch_id: 'branch-b' }],
    dirtyFields: ['bu', 'site', 'department', 'supervisor'],
  });
  assert.deepEqual(requests[0].body.employee_changes, {
    branch_id: 'branch-b', bu_full_name: 'Branch B', site: 'Same site label', default_work_location_id: 'site-b',
    department: 'New', reports_to: 'manager', line_manager: 'Chosen',
  });
});
