import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const leadership = read('../src/features/employees-hr/employees/components/add-employee/org/OrgLeadershipFields.tsx');
const shared = read('../src/features/employees-hr/employees/components/HeadOfDivisionDepartmentSelect.tsx');
const joining = read('../src/features/employees-hr/employees/components/add-employee/org/OrgJoiningInfoSection.tsx');

test('Joining Info uses Division and Head of Div. / Depart. labels', () => {
  assert.match(joining, /\$ui\("Division"\)/);
  assert.match(leadership, /\$ui\("Head of Div\. \/ Depart\."\)/);
  assert.doesNotMatch(leadership, /\$ui\("Head of Department"\)/);
});

test('division heads are fetched without stale cache and merged with department heads', () => {
  assert.match(shared, /api\.get<OrgJoiningDivisionItem\[\]>\("\/reference\/divisions", \{ cache: "no-store" \}\)/);
  assert.match(shared, /division\.head_of_division_name/);
  assert.match(shared, /division\.head_of_division_id/);
  assert.match(shared, /department\.head_of_department_name/);
  assert.match(shared, /fetchedDivisions\.forEach/);
  assert.match(shared, /activeOrgDepts\.forEach/);
});

test('selected division head preserves existing employee form mappings', () => {
  assert.match(leadership, /onChange\("head_of_department", name\)/);
  assert.match(leadership, /onChange\("head_of_department_id", headId\)/);
  assert.match(shared, /onChange\(matched\?\.label \|\| value, matched\?\.id \|\| ""\)/);
  assert.match(shared, /headId/);
});

test('editing an employee prefills division and the saved employee type', () => {
  const mapper = read('../src/features/employees-hr/employees/hooks/employeeEditFormMapper.ts');
  // Division must be carried from the employee row into the edit form.
  assert.match(mapper, /division: emp\.division \|\| ""/);

  // Employee type must display the saved value even when the option list spells it differently.
  assert.match(joining, /const currentType = form\.employment_type \|\| ""/);
  assert.match(joining, /const matchedType = employeeTypes\.find/);
  assert.match(joining, /const allEmployeeTypes = matchedType/);
  assert.match(joining, /options=\{allEmployeeTypes\}/);
  assert.match(joining, /value=\{matchedType \|\| currentType\}/);
  assert.doesNotMatch(joining, /value=\{form\.employment_type \|\| "Full-Time"\}/);
});
