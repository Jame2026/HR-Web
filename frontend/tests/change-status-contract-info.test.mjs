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

test('contractDateUtils provides calculateContractEndDate and getContractPeriodMonths', () => {
  const dateUtils = read('../src/features/employees-hr/employees/utils/contractDateUtils.ts');
  assert.match(dateUtils, /export function getContractPeriodMonths/);
  assert.match(dateUtils, /export function calculateContractEndDate/);
});
