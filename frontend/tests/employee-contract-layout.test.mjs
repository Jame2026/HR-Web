import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const contract = read('../src/features/employees-hr/employees/components/add-employee/org/OrgContractInfoSection.tsx');
const leadership = read('../src/features/employees-hr/employees/components/add-employee/org/OrgLeadershipFields.tsx');

test('contract fields follow Contract Type with Effective Date and End Date', () => {
  const type = contract.indexOf('$ui("Contract Type")');
  const effective = contract.indexOf('$ui("Effective Date")');
  const end = contract.indexOf('$ui("End Date")');
  const salary = contract.indexOf('$ui("Salary")');
  assert.ok(type >= 0 && effective > type && end > effective && salary > end);
  assert.match(contract, /value=\{form\.contract_effective_date \|\| form\.start_date \|\| ""\}/);
  assert.match(contract, /value=\{form\.contract_end_date \|\| form\.fdc_end_date \|\| ""\}/);
});

test('Head of Div. / Depart. remains directly after Supervisor Name', () => {
  const supervisor = leadership.indexOf('$ui("Supervisor Name")');
  const head = leadership.indexOf('$ui("Head of Div. / Depart.")');
  const approval = leadership.indexOf('$ui("Approval Condition")');
  assert.ok(supervisor >= 0 && head > supervisor && approval > head);
});
