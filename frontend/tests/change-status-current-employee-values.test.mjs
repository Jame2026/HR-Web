import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const utilsPath = 'features/employees-hr/employees/components/overview/movements/movementDisplayUtils.ts';

function loadUtils() {
  const cache = new Map();
  function load(path) {
    path = resolve(src, path);
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function('exports', 'require', compiled)(exports, (name) => {
      if (name.startsWith('.')) return load(resolve(dirname(path), name) + '.ts');
      throw new Error(`Unexpected dependency ${name}`);
    });
    return exports;
  }
  return load(utilsPath);
}

// The employee row after a promotion: the authoritative current details.
const employee = {
  id: 'employee-1',
  division: 'FINANCE',
  department: 'CREATIVE',
  position: 'Admin / Accountant',
  role: 'Admin / Accountant',
  employee_level: 'Senior',
  bu_full_name: 'Head Office',
  site: 'Phnom Penh',
  employment_type: 'Full-Time',
  line_manager: 'Current Manager',
  head_of_department: 'Current Head',
  contract_type: '1-YEAR FDC',
  contract_effective_date: '2026-10-26',
  contract_end_date: '2027-10-25',
  basic_salary: 900,
  contract_rate: 900,
  contract_rate_after: 1100,
  contract_rate_currency: 'USD',
  contract_rate_after_currency: 'USD',
  payroll_structure: 'Gross',
  rate_items: [{ name: 'Travel', amount: 20 }],
  branches: { name: 'Head Office' },
  work_locations: { name: 'Phnom Penh' },
};

// Original joining snapshot: never applied to the employee row.
const joinMovement = {
  id: 'join-1',
  title: 'Join',
  effective_date: '2020-01-01',
  application_status: null,
  new_values: { division: 'HR & ADMIN', department: 'HR', position: 'Junior Officer', employment_type: 'PROBATION' },
};

test('legacy records (including Join) display the current employee record, not the join-era snapshot', () => {
  const { movementDisplayValues } = loadUtils();
  const values = movementDisplayValues(joinMovement, employee);

  assert.equal(values.department, 'CREATIVE');
  assert.equal(values.division, 'FINANCE');
  assert.equal(values.position, 'Admin / Accountant');
  assert.equal(values.role, 'Admin / Accountant');
  assert.equal(values.employment_type, 'Full-Time');
  assert.equal(values.contract_type, '1-YEAR FDC');
  assert.equal(values.contract_rate, 900);
  assert.equal(values.contract_rate_after, 1100);
  assert.equal(values.bu_full_name, 'Head Office');
  assert.equal(values.site, 'Phnom Penh');
  assert.equal(values.supervisor, 'Current Manager');
  assert.deepEqual(values.rate_items, [{ name: 'Travel', amount: 20 }]);
  assert.notEqual(values.department, joinMovement.new_values.department);
});

test('applied movements keep their own saved snapshot as history', () => {
  const { movementDisplayValues } = loadUtils();
  const applied = { ...joinMovement, application_status: 'applied', new_values: { department: 'Accounting', position: 'Supervisor' } };
  const values = movementDisplayValues(applied, employee);
  assert.equal(values.department, 'Accounting');
  assert.equal(values.position, 'Supervisor');
});

test('pending and blocked movements keep their planned snapshot', () => {
  const { movementDisplayValues } = loadUtils();
  for (const status of ['pending', 'blocked']) {
    const values = movementDisplayValues({ ...joinMovement, application_status: status, new_values: { department: `Planned ${status}` } }, employee);
    assert.equal(values.department, `Planned ${status}`);
  }
});

test('a legacy record without an available employee still renders no invented values', () => {
  const { movementDisplayValues } = loadUtils();
  assert.deepEqual(movementDisplayValues(joinMovement, null), {});
  assert.deepEqual(movementDisplayValues({ ...joinMovement, new_values: undefined }, undefined), {});
});

test('the three Change Status views resolve values through the shared resolver', () => {
  const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const card = read('features/employees-hr/employees/components/overview/movements/EmployeeMovementCard.tsx');
  const grid = read('features/employees-hr/status-changes/components/detail/MovementHistoryGridCard.tsx');
  const detail = read('features/employees-hr/status-changes/components/ViewEmployeeChangeStatusDetail.tsx');

  for (const source of [card, grid, detail]) {
    assert.match(source, /movementDisplayValues/);
  }
  // The history grid and detail page must not read the raw snapshot directly anymore.
  assert.doesNotMatch(grid, /m\.new_values\?\./);
  assert.doesNotMatch(detail, /activeMovement\.new_values\?\./);
});
