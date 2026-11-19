import assert from 'node:assert/strict';
import test from 'node:test';
import { projectDirectoryEmployee, projectEmployee } from '../mappers/employee-projection.js';

const row = {
  id: 'e1', first_name: 'Sam', branch_id: 'b1', reports_to: 'e2',
  basic_salary: '1200.00', bank_accounts: [{ number: '123' }], national_id_number: 'N1',
  date_of_birth: '1990-01-01', phone: '012', permanent_address: 'x', brand_new_column: 'secret',
};

test('basic projection keeps directory fields only', () => {
  assert.deepEqual(projectEmployee(row, false), { id: 'e1', first_name: 'Sam', branch_id: 'b1', reports_to: 'e2' });
});

test('unknown columns are hidden by default', () => {
  assert.equal('brand_new_column' in projectEmployee(row, false), false);
});

test('full projection keeps every field', () => {
  assert.deepEqual(projectEmployee(row, true), row);
});

test('date-only columns use YYYY-MM-DD', () => {
  assert.equal(projectEmployee({ id: 'e1', join_date: new Date('2025-09-15T00:00:00.000Z') }, false).join_date, '2025-09-15');
});

test('directory rows never expose movement data or a change status', () => {
  const directoryRow = { ...row, employee_movements: [{ title: 'Promotion' }] };
  assert.deepEqual(projectDirectoryEmployee(directoryRow, false), {
    id: 'e1', first_name: 'Sam', branch_id: 'b1', reports_to: 'e2',
  });
  const full = projectDirectoryEmployee(directoryRow, true);
  assert.equal('employee_movements' in full, false);
  assert.equal('current_change_status' in full, false);

  // Whatever movements the query happens to return, none of them reach the directory payload.
  for (const movements of [[], [{ title: 'Join' }], [{ title: 'Change Contract' }, { title: 'Promotion' }]]) {
    const projected = projectDirectoryEmployee({ ...row, employee_movements: movements }, false);
    assert.equal('current_change_status' in projected, false);
    assert.equal('change_statuses' in projected, false);
  }
});
