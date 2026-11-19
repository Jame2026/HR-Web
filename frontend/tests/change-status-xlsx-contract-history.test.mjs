import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/employees-hr/status-changes/exports/exportMovementsXLSX.ts', import.meta.url), 'utf8');

async function exportRows(movements) {
  let rows;
  let sheetName;
  const workbook = {};
  const XLSX = {
    utils: {
      json_to_sheet(data) { rows = data; return { data }; },
      book_new() { return workbook; },
      book_append_sheet(target, _sheet, name) { assert.equal(target, workbook); sheetName = name; },
    },
    writeFile(target) { assert.equal(target, workbook); },
  };
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  new Function('require', 'exports', 'module', code)(specifier => {
    if (specifier === 'xlsx') return XLSX;
    if (specifier === '../constants') return { MOVEMENT_TYPES: {} };
    if (specifier === '@/shared/lib/employeeName') return { formatKhmerFullName: employee => `${employee.last_name} ${employee.first_name}` };
    throw new Error(`Unexpected import: ${specifier}`);
  }, exports, { exports });
  assert.equal(await exports.exportMovementsXLSX(movements), true);
  assert.equal(sheetName, 'Change Status');
  return rows;
}

const employee = {
  id: 'employee-1', first_name: 'Employee', last_name: 'Preview', employee_code: '001',
  contract_type: 'FDC', contract_effective_date: '2024-01-01', contract_end_date: '2024-12-31',
  basic_salary: 100, contract_rate_after: 200,
};

test('Excel exports each employment movement with its own contract info', async () => {
  const rows = await exportRows([
    {
      id: 'movement-1', employee_id: employee.id, title: 'First Contract', movement_type: 'change_contract',
      effective_date: '2025-01-01', new_values: {
        contract_type: 'FDC', contract_effective_date: '2025-01-01', contract_end_date: '2025-12-31',
        basic_salary: 500, contract_rate_after: 600,
      }, employees: employee,
    },
    {
      id: 'movement-2', employee_id: employee.id, title: 'Second Contract', movement_type: 'change_contract',
      effective_date: '2026-01-01', new_values: {
        contract_type: 'UDC', contract_start_date: '2026-01-01', contract_end_date: null,
        salary: 700, salary_after_contract: 800,
      }, employees: employee,
    },
  ]);

  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row => row['Employee Name']), ['Preview Employee', 'Preview Employee']);
  assert.deepEqual(rows.map(row => row['Status Type']), ['First Contract', 'Second Contract']);
  assert.deepEqual(rows.map(row => row['Contract Type']), ['FDC', 'UDC']);
  assert.deepEqual(rows.map(row => row['Contract Date']), [
    '01/01/2025 - 31/12/2025',
    '01/01/2026 - Ongoing',
  ]);
  assert.deepEqual(rows.map(row => row.Salary), ['500.00', '700.00']);
  assert.deepEqual(rows.map(row => row['Salary After Probation']), ['600.00', '800.00']);
  assert.equal(rows[0].No, 1);
  assert.equal(rows[1].No, 2);
});

test('Excel keeps the existing empty-record layout', async () => {
  const rows = await exportRows([]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]['Employee Name'], 'No records found');
  assert.equal(rows[0]['Contract Date'], '—');
});
