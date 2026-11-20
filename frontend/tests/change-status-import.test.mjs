import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

function loadTs(relativePath, stubs = {}) {
  const filename = fileURLToPath(new URL(relativePath, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('exports', 'require', 'module', compiled)(module.exports, (name) => {
    if (Object.hasOwn(stubs, name)) return stubs[name];
    throw new Error(`Unexpected dependency: ${name}`);
  }, module);
  return module.exports;
}

const parserPath = '../src/features/employees-hr/status-changes/components/import/importChangeStatusParser.ts';
const hookPath = '../src/features/employees-hr/status-changes/components/import/useImportChangeStatus.ts';
const employee = {
  id: 'employee-1', employee_code: 'EMP001', first_name: 'Test', last_name: 'Employee',
  branch_id: 'branch-1', default_work_location_id: 'site-1', division: 'Operations',
  department: 'Engineering', role: 'Staff', employment_type: 'FULL-TIME', employee_level: 'Junior',
  contract_type: 'PERMANENT (UDC)', contract_rate: 100, contract_rate_after: 120,
};
const importedRow = {
  rowNumber: 1, effectiveDate: '2026-11-20', statusType: 'Promotion', movementType: 'promote',
  employeeCode: 'EMP001', employeeName: 'Test Employee', matchedEmployee: employee,
  division: 'Operations', department: 'Engineering', position: 'Manager', bu: 'Main BU', site: 'Main Office',
  contractType: 'PERMANENT (UDC)', contractDate: 'Ongoing', employeeLevel: 'Junior', employeeType: 'FULL-TIME',
  supervisor: '—', salary: '$100.00', salaryNum: 100, salaryAfterProbation: '$120.00',
  salaryAfterProbNum: 120, remarks: 'Promotion', status: 'Recorded', isValid: true, isDuplicate: false, errors: [],
};

test('Join imports are skipped when one exists and rejected after other movement history', () => {
  const { parseMovementRows } = loadTs(parserPath);
  const row = { 'Effective date': '20/11/2026', 'Status Type': 'Join', 'Employee Code': 'EMP001' };
  const existingJoin = { employee_id: employee.id, title: 'Join', movement_type: 'change_contract', effective_date: '2020-01-01' };
  const [duplicate] = parseMovementRows([row], [employee], [existingJoin]);
  assert.equal(duplicate.isDuplicate, true);
  assert.equal(duplicate.isValid, false);
  assert.match(duplicate.errors.join(' '), /Already exists/);

  const [afterChange] = parseMovementRows([row], [employee], [{ employee_id: employee.id, title: 'Promotion', movement_type: 'promote', effective_date: '2025-01-01' }]);
  assert.equal(afterChange.isValid, false);
  assert.match(afterChange.errors.join(' '), /cannot be recreated/);
});

test('ordinary movement duplicate checks accept serialized API dates', () => {
  const { parseMovementRows } = loadTs(parserPath);
  const [duplicate] = parseMovementRows([
    { 'Effective date': '20/11/2026', 'Status Type': 'Promotion', 'Employee Code': 'EMP001' },
  ], [employee], [{ employee_id: employee.id, title: 'Promotion', movement_type: 'promote', effective_date: '2026-11-20T00:00:00.000Z' }]);
  assert.equal(duplicate.isDuplicate, true);
  assert.equal(duplicate.isValid, false);
});

test('the exported head column parses without shifting salary, remark, or status', () => {
  const { parseMovementRows } = loadTs(parserPath);
  const [parsed] = parseMovementRows([{
    'Effective date': '20/11/2026', 'Status Type': 'Promotion', 'Employee Code': 'EMP001',
    'Supervisor': 'Manager Dara', 'Head of Div. / Depart.': 'Department Head',
    'Salary': '$500.00', 'Salary After Probation': '$550.00', 'Remark': 'Promoted', 'Status': 'Recorded',
  }], [employee]);
  assert.equal(parsed.headOfDepartment, 'Department Head');
  assert.equal(parsed.salaryNum, 500);
  assert.equal(parsed.salaryAfterProbNum, 550);
  assert.equal(parsed.remarks, 'Promoted');
  assert.equal(parsed.status, 'Recorded');
});

test('the downloaded template and preview include the current employee head column', () => {
  const source = readFileSync(new URL('../src/features/employees-hr/status-changes/components/ImportChangeStatusModal.tsx', import.meta.url), 'utf8');
  const preview = readFileSync(new URL('../src/features/employees-hr/status-changes/components/import/ImportChangeStatusPreview.tsx', import.meta.url), 'utf8');
  assert.match(source, /"Status Type": "Promotion"/);
  assert.doesNotMatch(source, /"Status Type": "Join"/);
  assert.match(source, /"Supervisor": emp0\?\.line_manager \|\| emp0\?\.supervisor \|\| "—"/);
  assert.match(source, /"Head of Div\. \/ Depart\.": emp0\?\.head_of_department \|\| "—"/);
  assert.match(source, /const currentSalary = emp0\?\.contract_rate \?\? emp0\?\.basic_salary/);
  assert.doesNotMatch(source, /"Salary": "\$500/);
  assert.match(preview, /<td className="p-2">\{r\.headOfDepartment\}<\/td>/);
  assert.ok(preview.indexOf('$ui("Supervisor")') < preview.indexOf('$ui("Head of Div. / Depart.")'));
  assert.ok(preview.indexOf('$ui("Head of Div. / Depart.")') < preview.indexOf('$ui("Salary")'));
  assert.match(preview, /role="region"[\s\S]*tabIndex=\{0\}/);
});

function loadCurrentStatus() {
  const displayUtils = loadTs('../src/features/employees-hr/employees/components/overview/movements/movementDisplayUtils.ts');
  return loadTs('../src/features/employees-hr/status-changes/components/import/importCurrentStatus.ts', {
    '@/features/employees-hr/employees/components/overview/movements/movementDisplayUtils': displayUtils,
  });
}

function loadImportHook(recordEmployeeMovement) {
  const toasts = [];
  const references = loadTs('../src/features/employees-hr/status-changes/components/import/importEmployeeReferences.ts');
  return {
    toasts,
    hook: loadTs(hookPath, {
      react: { useState: (initial) => [initial, () => {}] },
      '@/i18n/ui-text': { uiText: (text, values = {}) => Object.entries(values).reduce((result, [key, value]) => result.replace(`{{${key}}}`, String(value)), text) },
      '@/components/Toast': { toast: (...args) => toasts.push(args) },
      '../../services/movementService': { recordEmployeeMovement },
      './importEmployeeReferences': references,
      './importCurrentStatus': loadCurrentStatus(),
    }).useImportChangeStatus,
  };
}

test('a valid import resolves supervisor and department-head names to employee IDs', async () => {
  const requests = [];
  let successCount = 0;
  let closeCount = 0;
  const { hook, toasts } = loadImportHook(async (request) => { requests.push(request); return { id: 'movement-1' }; });
  const { commitImport } = hook({
    branches: [{ id: 'branch-1', name: 'Main BU' }],
    workLocations: [{ id: 'site-1', name: 'Main Office', branch_id: 'branch-1' }],
    employees: [
      { id: 'manager-1', first_name: 'Dara', last_name: 'Manager' },
      { id: 'head-1', first_name: 'Head', last_name: 'Department' },
    ],
    onSuccess: () => { successCount++; },
    onClose: () => { closeCount++; },
  });
  await commitImport([{ ...importedRow, supervisor: 'Mr. Manager Dara', headOfDepartment: 'Ms. Department Head' }]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].form.title, 'Promotion');
  assert.equal(requests[0].form.target_branch_id, 'branch-1');
  assert.equal(requests[0].form.target_reports_to, 'manager-1');
  assert.equal(requests[0].form.supervisor, 'Mr. Manager Dara');
  assert.equal(requests[0].form.head_of_department_id, 'head-1');
  assert.equal(requests[0].form.head_of_department, 'Ms. Department Head');
  assert.equal(successCount, 1);
  assert.equal(closeCount, 1);
  assert.equal(toasts.at(-1)[2], 'success');
});

test('unresolved supervisor and head names leave current employee references unchanged', async () => {
  const requests = [];
  const { hook } = loadImportHook(async (request) => { requests.push(request); return { id: 'movement-1' }; });
  const { commitImport } = hook({ branches: [], employees: [], onClose: () => {} });
  await commitImport([{ ...importedRow, supervisor: 'Unknown Manager', headOfDepartment: 'Unknown Head' }]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].form.target_reports_to, undefined);
  assert.equal(requests[0].form.supervisor, undefined);
  assert.equal(requests[0].form.head_of_department_id, undefined);
  assert.equal(requests[0].form.head_of_department, undefined);
});

test('a failed import shows the actual server explanation and stays open', async () => {
  let successCount = 0;
  let closeCount = 0;
  const { hook, toasts } = loadImportHook(async () => { throw new Error('Select the supervisor or head of department by employee'); });
  const { commitImport } = hook({ branches: [], onSuccess: () => { successCount++; }, onClose: () => { closeCount++; } });
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    await commitImport([importedRow]);
  } finally {
    console.error = originalConsoleError;
  }
  assert.equal(successCount, 0);
  assert.equal(closeCount, 0);
  assert.equal(toasts.at(-1)[2], 'error');
  assert.match(toasts.at(-1)[1], /Select the supervisor or head of department by employee/);
});

test('only the latest eligible imported row is current for each employee', () => {
  const { currentImportRowNumbers } = loadCurrentStatus();
  const now = new Date('2026-11-20T12:00:00+07:00');
  const rows = [
    { ...importedRow, rowNumber: 1, effectiveDate: '2026-11-18', statusType: 'Older' },
    { ...importedRow, rowNumber: 2, effectiveDate: '2026-11-20', statusType: 'Current' },
    { ...importedRow, rowNumber: 3, effectiveDate: '2026-12-20', statusType: 'Future' },
  ];
  assert.deepEqual([...currentImportRowNumbers(rows, [], now)], [2]);

  const existingCurrent = {
    id: 'existing-current', employee_id: employee.id, title: 'Promotion', movement_type: 'promote',
    effective_date: '2026-11-20', created_at: '2026-11-20T01:00:00Z', application_status: 'applied',
  };
  assert.equal(currentImportRowNumbers([{ ...importedRow, effectiveDate: '2026-11-19' }], [existingCurrent], now).size, 0);
  assert.deepEqual([...currentImportRowNumbers([{ ...importedRow, effectiveDate: '2026-11-20' }], [existingCurrent], now)], [1]);
});

test('a future or non-current import is saved without applying employee changes', async () => {
  const requests = [];
  const { hook } = loadImportHook(async (request) => { requests.push(request); return { id: 'movement-1' }; });
  const { commitImport } = hook({
    branches: [], employees: [], movements: [{
      id: 'current-promotion', employee_id: employee.id, title: 'Promotion', movement_type: 'promote',
      effective_date: '2026-11-20', created_at: '2026-11-20T01:00:00Z', application_status: 'applied',
    }], onClose: () => {},
  });
  await commitImport([{ ...importedRow, effectiveDate: '2099-12-20', statusType: 'Transfer', movementType: 'transfer' }]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].applyToEmployee, false);
});
