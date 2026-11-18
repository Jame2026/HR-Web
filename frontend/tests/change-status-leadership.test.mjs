import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const createModal = read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx');
const editModal = read('../src/features/employees-hr/employees/components/overview/movements/EditMovementInfoModal.tsx');
const fields = read('../src/features/employees-hr/employees/components/change-status/ChangeStatusCompFields.tsx');
const createForm = read('../src/features/employees-hr/employees/components/change-status/useChangeStatusForm.ts');
const editForm = read('../src/features/employees-hr/employees/components/overview/movements/useEditMovementForm.ts');
const createSubmit = read('../src/features/employees-hr/employees/components/change-status/changeStatusSubmit.ts');
const editSubmit = read('../src/features/employees-hr/employees/components/overview/movements/editMovementService.ts');
const payload = read('../src/features/employees-hr/status-changes/services/movementPayloadBuilder.ts');

test('create and edit Change Status forms render the shared head selector after Supervisor Name', () => {
  for (const modal of [createModal, editModal]) {
    assert.match(modal, /headOfDepartment=\{form\.headOfDepartment\}/);
    assert.match(modal, /headOfDepartmentId=\{form\.headOfDepartmentId\}/);
  }
  const supervisor = fields.indexOf('$ui("Supervisor Name")');
  const head = fields.indexOf('$ui("Head of Div. / Depart.")');
  const salary = fields.indexOf('$ui("Salary Type")');
  assert.ok(supervisor >= 0 && head > supervisor && salary > head);
  assert.match(fields, /<HeadOfDivisionDepartmentSelect/);
});

test('create and edit forms initialize and submit head name and ID', () => {
  assert.match(createForm, /setHeadOfDepartment\(selectedEmployee\.head_of_department/);
  assert.match(createForm, /setHeadOfDepartmentId\(selectedEmployee\.head_of_department_id/);
  assert.match(createForm, /headOfDepartment: fields\.headOfDepartment/);
  assert.match(createForm, /headOfDepartmentId: fields\.headOfDepartmentId/);
  assert.match(editForm, /setHeadOfDepartment\((?:newV\.head_of_department|initial\.headOfDepartment)/);
  assert.match(editForm, /setHeadOfDepartmentId\((?:newV\.head_of_department_id|initial\.headOfDepartmentId)/);
  assert.match(editForm, /headOfDepartment: fields\.headOfDepartment/);
  assert.match(editForm, /headOfDepartmentId: fields\.headOfDepartmentId/);
});

test('movement and employee update payloads include leadership values', () => {
  assert.match(createSubmit, /head_of_department: (?:headOfDepartment|value\("headOfDepartment", params\.headOfDepartment\))/);
  assert.match(createSubmit, /head_of_department_id: (?:headOfDepartmentId|value\("headOfDepartmentId", params\.headOfDepartmentId\))/);
  assert.match(editSubmit, /head_of_department: (?:payload\.headOfDepartment|value\("headOfDepartment"\))/);
  assert.match(editSubmit, /head_of_department_id: (?:payload\.headOfDepartmentId|value\("headOfDepartmentId"\))/);
  assert.match(payload, /put\("head_of_department", form\.head_of_department\)/);
  assert.match(payload, /put\("head_of_department_id", form\.head_of_department_id\)/);
  assert.match(payload, /diffEmployeeChanges\(updates, baseline\)/);
});
