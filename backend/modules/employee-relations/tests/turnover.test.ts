import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTurnover } from '../services/turnover.js';

const employee = {
  first_name: 'Dara', last_name: 'Test', status: 'active', branch_id: 'A',
  join_date: new Date('2026-09-01'), employee_exits: [], employee_movements: [],
};
const move = (date: string, from: string, to: string) => ({
  effective_date: new Date(date), previous_values: { branch_id: from }, new_values: { branch_id: to },
});
const exit = (date: string) => ({ last_working_day: new Date(date), exit_type: 'resignation' });
function october(rows: Parameters<typeof calculateTurnover>[0], scope: string | null = null) {
  return calculateTurnover(rows, ['A', 'B'].map(id => ({ id, name: id })),
    new Date('2026-10-01'), new Date('2026-10-31'), scope, () => !scope);
}

test('uses dates for joins and exits, including future exits on currently inactive profiles', () => {
  const [a] = october([
    { ...employee, join_date: new Date('2026-10-01'), employee_exits: [exit('2026-10-31')] },
    { ...employee, status: 'inactive', employee_exits: [exit('2026-11-01')] },
    { ...employee, employee_exits: [exit('2026-09-30')] },
    { ...employee, join_date: new Date('2026-11-01') },
    { ...employee, status: 'inactive' },
  ]);
  assert.deepEqual([a.opening.length, a.joins.length, a.exits.length, a.exits[0].exitType, a.closing.length, a.missing],
    [1, 1, 1, 'resignation', 1, 1]);
});

test('one transfer produces both directions and ignores same-branch and subsequent month changes', () => {
  const rows = [{ ...employee, employee_movements: [
    move('2026-10-01', 'A', 'A'), move('2026-10-15', 'A', 'B'), move('2026-11-01', 'B', 'A'),
  ] }];
  const [a, b] = october(rows);
  assert.deepEqual([a.opening.length, a.outgoing.length, a.closing.length], [1, 1, 0]);
  assert.deepEqual([b.opening.length, b.incoming.length, b.closing.length], [0, 1, 1]);
  assert.equal(a.exits.length + b.joins.length, 0);
  const scoped = october(rows, 'B');
  assert.equal(scoped.length, 1);
  assert.equal(scoped[0].incoming[0].name, null);
});

test('assigns an exit after a transfer to the receiving branch', () => {
  const [a, b] = october([{ ...employee, branch_id: 'B', employee_movements: [move('2026-10-02', 'A', 'B')],
    employee_exits: [exit('2026-10-08')] }]);
  assert.equal(a.exits.length, 0);
  assert.equal(b.exits.length, 1);
  assert.equal(b.closing.length, 0);
});

test('all effective exits count once and restricted details omit exit types', () => {
    const rows = ['Fail Probation', 'Resignation', 'Termination', 'Contract Expiration'].map(exit_type => ({
        ...employee, employee_exits: [{ ...exit('2026-10-10'), exit_type }],
    }));
    const [a] = october(rows);
    assert.equal(a.opening.length, 4);
    assert.equal(a.exits.length, 4);
    assert.equal(a.closing.length, 0);
    assert.equal(a.exits[0].exitType, 'Fail Probation');
    const [restricted] = october(rows, 'A');
    assert.equal(restricted.exits.length, 4);
    assert.equal(restricted.exits[0].exitType, undefined);
});
