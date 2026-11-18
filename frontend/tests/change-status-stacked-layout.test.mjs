import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [fieldRow, employee, compensation, organization, contract] = await Promise.all([
  read('../src/features/employees-hr/employees/components/change-status/FieldRow.tsx'),
  read('../src/features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSection.tsx'),
  read('../src/features/employees-hr/employees/components/change-status/ChangeStatusCompFields.tsx'),
  read('../src/features/employees-hr/employees/components/change-status/ChangeStatusOrgFields.tsx'),
  read('../src/features/employees-hr/employees/components/change-status/ChangeStatusContractFields.tsx'),
]);

test('shared Change Status rows place labels horizontally with full-width controls', () => {
  assert.match(fieldRow, /sm:w-52/);
  assert.match(fieldRow, /sm:flex-row/);
  assert.match(fieldRow, /text-sm font-semibold/);
  assert.match(fieldRow, /flex-1 min-w-0/);
});

test('employee and compensation fields use the shared FieldRow layout', () => {
  for (const source of [employee, compensation]) {
    assert.match(source, /import \{ FieldRow \}/);
    assert.match(source, /<FieldRow/);
  }
});

test('organization and contract sections inherit the shared row', () => {
  assert.match(organization, /import \{ FieldRow \}/);
  assert.match(contract, /import \{ FieldRow \}/);
});

test('row conversion does not add an external icon library or leading-icon component', () => {
  for (const source of [fieldRow, employee, compensation]) {
    assert.doesNotMatch(source, /@iconify|AppIcon|leadingIcon/);
  }
});
