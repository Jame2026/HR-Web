import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const leadership = read('../src/features/employees-hr/employees/components/add-employee/org/OrgLeadershipFields.tsx');
const joining = read('../src/features/employees-hr/employees/components/add-employee/org/OrgJoiningInfoSection.tsx');

test('Joining Info uses Division and Head of Div. / Depart. labels', () => {
  assert.match(joining, /\$ui\("Division"\)/);
  assert.match(leadership, /\$ui\("Head of Div\. \/ Depart\."\)/);
  assert.doesNotMatch(leadership, /\$ui\("Head of Department"\)/);
});

test('division heads are fetched and merged with department heads', () => {
  assert.match(leadership, /api\.get<OrgJoiningDivisionItem\[\]>\("\/reference\/divisions", \{ cache: "no-store" \}\)/);
  assert.match(leadership, /division\.head_of_division_name/);
  assert.match(leadership, /division\.head_of_division_id/);
  assert.match(leadership, /department\.head_of_department_name/);
  assert.match(leadership, /fetchedDivisions\.forEach/);
  assert.match(leadership, /activeOrgDepts\.forEach/);
});

test('selected division head preserves existing employee form mappings', () => {
  assert.match(leadership, /onChange\("head_of_department", matched \? matched\.label : value\)/);
  assert.match(leadership, /onChange\("head_of_department_id", matched\?\.id \|\| ""\)/);
  assert.match(leadership, /form\.head_of_department_id/);
});
