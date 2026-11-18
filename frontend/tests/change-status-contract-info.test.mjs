import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('ChangeStatusContractFields renders CONTRACT INFO with Contract Type, Start Date, End Date, and Rate After Probation', () => {
  const contractFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx');
  assert.match(contractFields, /\{\$ui\("CONTRACT INFO"\)\}/);
  assert.match(contractFields, /label=\{\$ui\("Contract Type"\)\}\s*required/);
  assert.match(contractFields, /label=\{\$ui\("Start Date"\)\}\s*required/);
  assert.match(contractFields, /label=\{\$ui\("End Date"\)\}\s*required/);
  assert.match(contractFields, /label=\{\$ui\("Rate After Probation"\)\}/);
  assert.match(contractFields, /DatePickerDMY/);
  assert.match(contractFields, /SearchableSelect/);
});

test('ChangeStatusContractFields shows "Never" for open-ended contracts (UDC/permanent/unfixed)', () => {
  const contractFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx');
  assert.match(contractFields, /isOpenEndedContract/);
  assert.match(contractFields, /lower\.includes\("udc"\)/);
  assert.match(contractFields, /lower\.includes\("permanent"\)/);
  assert.match(contractFields, /\{\$ui\("Never"\)\}/);
  // The end date is not editable for these contracts; the picker only renders otherwise.
  assert.match(contractFields, /isOpenEndedContract \? \(/);
});

test('Contract Info is only editable for change-contract status types', () => {
  const modal = read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx');
  const infoSection = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusInfoSection.tsx');
  const contractFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx');
  const formHook = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusForm.ts');

  assert.match(formHook, /isChangeContractType/);
  assert.match(modal, /contractEditable=\{form\.isChangeContractType\}/);
  assert.match(infoSection, /disabled=\{!contractEditable\}/);
  assert.match(contractFields, /disabled = false/);
  assert.match(contractFields, /if \(disabled\) return;/);
  assert.match(contractFields, /<SearchableSelect[\s\S]*disabled=\{disabled\}/);
});

test('Rate After Probation data is cleared for change-contract status types', () => {
  const contractFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx');
  const formHook = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusForm.ts');

  // The field stays visible (the form does not change), only its value is reset.
  assert.match(contractFields, /label=\{\$ui\("Rate After Probation"\)\}/);
  assert.match(formHook, /setSalaryAfterProbation\(""\)/);
  // The employee's value is restored for non-contract status types.
  assert.match(formHook, /setSalaryAfterProbation\(selectedEmployee\.contract_rate_after/);
});

test('ChangeStatusCompFields does not contain Contract Type or Salary After Probation', () => {
  const compFields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusCompFields.tsx');
  assert.doesNotMatch(compFields, /label=\{\$ui\("Contract Type"\)\}/);
  assert.doesNotMatch(compFields, /\{\$ui\("Salary After Probation \(\$\)"\)\}/);
  assert.match(compFields, /\{\$ui\("Supervisor Name"\)\}/);
  assert.match(compFields, /\{\$ui\("Salary Type"\)\}/);
  assert.match(compFields, /\{\$ui\("Remark"\)\}/);
});

test('ChangeStatusInfoSection separates CHANGE STATUS INFO and CONTRACT INFO', () => {
  const infoSection = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusInfoSection.tsx');
  assert.match(infoSection, /\{\$ui\("CHANGE STATUS INFO"\)\}/);
  assert.match(infoSection, /<ChangeStatusContractFields/);
});

test('useChangeStatusForm prefills the latest contract and clears it for change-contract types', () => {
  const formHook = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusForm.ts');

  assert.match(formHook, /fetchLatestContractForEmployee/);
  assert.match(formHook, /getStoredChangeStatusTypes/);
  assert.match(formHook, /type\.change_contract/);
  // Fetched/employee contract is shown by default.
  assert.match(formHook, /setContractType\(source\.contractType\)/);
  assert.match(formHook, /setContractStartDate\(source\.startDate\)/);
  assert.match(formHook, /setContractEndDate\(source\.endDate\)/);
  // A new contract starts blank and on the effective date.
  assert.match(formHook, /setContractType\(""\)/);
  assert.match(formHook, /setContractEndDate\(""\)/);
  assert.match(formHook, /fields\.effectiveDate \|\| new Date\(\)/);
});

test('fetchLatestContractForEmployee reads the authoritative current employee contract', () => {
  const service = read('../src/features/employees-hr/status-changes/services/movementService.ts');
  const start = service.indexOf('export async function fetchLatestContractForEmployee');
  const end = service.indexOf('export class MovementDeletionError', start);
  const current = service.slice(start, end);

  assert.match(current, /api\.get<MovementEmployeeInput>\(`\/employees\/\$\{encodeURIComponent\(employeeId\)\}`\)/);
  assert.match(current, /employee\.contract_type/);
  assert.match(current, /employee\.contract_effective_date/);
  assert.match(current, /employee\.contract_end_date/);
  assert.doesNotMatch(current, /recordTable|new_values/);
});

test('contract period displays use the shared end-date calculation', () => {
  const sources = [
    '../src/features/employees-hr/employees/components/overview/movements/EmployeeMovementCard.tsx',
    '../src/features/employees-hr/status-changes/components/detail/MovementHistoryGridCard.tsx',
    '../src/features/employees-hr/status-changes/components/ViewEmployeeChangeStatusDetail.tsx',
  ];
  for (const path of sources) {
    const source = read(path);
    assert.match(source, /calculateContractEndDate/, path);
    assert.doesNotMatch(source, /setFullYear/, path);
  }
});

test('contractDateUtils provides calculateContractEndDate and getContractPeriodMonths', () => {
  const dateUtils = read('../src/features/employees-hr/employees/utils/contractDateUtils.ts');
  assert.match(dateUtils, /export function getContractPeriodMonths/);
  assert.match(dateUtils, /export function calculateContractEndDate/);
  // End date is one day before the period completes (except UDC, which has no period).
  assert.match(dateUtils, /d\.setDate\(d\.getDate\(\) - 1\)/);
});
