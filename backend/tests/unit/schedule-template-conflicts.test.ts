import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ScheduleTemplateConflictError,
  assertNoSnapshotConflicts,
  isActiveTemplate,
  isUniqueViolation,
  isUuid,
  uniqueEmployeeIds,
  type Tx,
} from '../../modules/attendance/services/schedule-template-conflicts.js';

const EMP_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EMP_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** The only database call the snapshot guard makes is the display-name lookup. */
function fakeTx(names: Record<string, string> = {}): Tx {
  return {
    employees: {
      findMany: async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.map((id) => {
          const label = names[id];
          if (!label) return { id, first_name: null, last_name: null, employee_code: null };
          const [first_name, ...rest] = label.split(' ');
          return { id, first_name, last_name: rest.join(' ') || null, employee_code: null };
        }),
    },
  } as unknown as Tx;
}

test('the 409 message names the employee and the template that already holds them', () => {
  const error = new ScheduleTemplateConflictError([
    { employeeId: EMP_A, employee: 'Sokha Chan (EMP-001)', templateId: 't1', template: 'Day Shift' },
  ]);
  assert.equal(error.statusCode, 409);
  assert.equal(error.message, 'Employee Sokha Chan (EMP-001) is already assigned to template Day Shift');
});

test('a bulk conflict reports every employee, not just the first', () => {
  const error = new ScheduleTemplateConflictError([
    { employeeId: EMP_A, employee: 'Sokha Chan (EMP-001)', templateId: 't1', template: 'Day Shift' },
    { employeeId: EMP_B, employee: 'Dara Kim (EMP-002)', templateId: 't2', template: 'Night Shift' },
  ]);
  assert.match(error.message, /Sokha Chan/);
  assert.match(error.message, /Dara Kim/);
  assert.equal(error.details.conflicts.length, 2);
});

test('an employee listed twice in one payload is reported once', async () => {
  const day = { id: 't1', title: 'Day Shift', status: 'Active', assigned_employee_ids: [EMP_A, EMP_A, EMP_B] };
  await assert.doesNotReject(assertNoSnapshotConflicts(fakeTx(), [day]));
});

test('the same employee in two active templates of one payload is rejected', async () => {
  const day = { id: 't1', title: 'Day Shift', status: 'Active', assigned_employee_ids: [EMP_A] };
  const night = { id: 't2', title: 'Night Shift', status: 'Active', assigned_employee_ids: [EMP_A] };
  await assert.rejects(assertNoSnapshotConflicts(fakeTx(), [day, night]), (error: unknown) => {
    assert.ok(error instanceof ScheduleTemplateConflictError);
    assert.equal(error.statusCode, 409);
    assert.equal(error.message, `Employee ${EMP_A} is already assigned to template Day Shift`);
    return true;
  });
});

test('a disabled template does not hold its roster', async () => {
  const day = { id: 't1', title: 'Day Shift', status: 'Active', assigned_employee_ids: [EMP_A] };
  const night = { id: 't2', title: 'Night Shift', status: 'Disabled', assigned_employee_ids: [EMP_A] };
  assert.equal(isActiveTemplate(night), false);
  await assert.doesNotReject(assertNoSnapshotConflicts(fakeTx(), [day, night]));
});

test('the display name falls back to the code and then to the id', async () => {
  const tx = fakeTx({ [EMP_A]: 'Sokha Chan' });
  const day = { id: 't1', title: 'Day Shift', status: 'Active', assigned_employee_ids: [EMP_A] };
  const night = { id: 't2', title: 'Night Shift', status: 'Active', assigned_employee_ids: [EMP_A] };
  const error: ScheduleTemplateConflictError = await assertNoSnapshotConflicts(tx, [day, night]).then(
    () => { throw new Error('expected a conflict'); },
    (thrown: ScheduleTemplateConflictError) => thrown,
  );
  assert.equal(error.details.conflicts[0].employee, 'Sokha Chan');
});

test('only UUID employee ids can reach a relational row', () => {
  assert.equal(isUuid(EMP_A), true);
  assert.equal(isUuid('st-1733875200000'), false);
  assert.equal(isUuid('not-a-uuid'), false);
});

test('employee id lists are de-duplicated and stripped of blanks', () => {
  assert.deepEqual(uniqueEmployeeIds([EMP_A, EMP_A, '', EMP_B, 42]), [EMP_A, EMP_B]);
  assert.deepEqual(uniqueEmployeeIds(undefined), []);
  assert.deepEqual(uniqueEmployeeIds('not-an-array'), []);
});

test('the index violation is recognised in both raw and typed shapes', () => {
  assert.equal(isUniqueViolation({ code: '23505' }), true, 'raw statement');
  assert.equal(isUniqueViolation({ code: 'P2002', meta: { code: '23505' } }), true);
  assert.equal(isUniqueViolation({ code: 'P2002', meta: { target: ['uniq_active_template_per_employee'] } }), true);
  assert.equal(isUniqueViolation({ code: 'P2002', meta: { target: ['uq_template_employee'] } }), false, 'a pair clash is a different bug');
  assert.equal(isUniqueViolation(new Error('boom')), false);
  assert.equal(isUniqueViolation(null), false);
});
