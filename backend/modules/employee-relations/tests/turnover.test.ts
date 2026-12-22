import { Prisma } from '@prisma/client';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTurnover, reportPeriod } from '../services/turnover.js';

const employee = {
    first_name: 'Dara',
    last_name: 'Test',
    status: 'active',
    branch_id: 'A',
    join_date: new Date('2026-09-01'),
    employee_exits: [],
    employee_movements: [],
};
const move = (date: string, from: string, to: string) => ({
    effective_date: new Date(date),
    previous_values: { branch_id: from },
    new_values: { branch_id: to },
});
const exit = (date: string) => ({ last_working_day: new Date(date), exit_type: 'resignation' });
function october(rows: Parameters<typeof calculateTurnover>[0], scope: string | null = null) {
    return calculateTurnover(
        rows,
        ['A', 'B'].map((id) => ({ id, name: id })),
        new Date('2026-10-01'),
        new Date('2026-10-31'),
        scope,
        () => !scope,
    );
}

test('uses dates for joins and exits, including future exits on currently inactive profiles', () => {
    const [a] = october([
        { ...employee, join_date: new Date('2026-10-01'), employee_exits: [exit('2026-10-31')] },
        { ...employee, status: 'inactive', employee_exits: [exit('2026-11-01')] },
        { ...employee, employee_exits: [exit('2026-09-30')] },
        { ...employee, join_date: new Date('2026-11-01') },
        { ...employee, status: 'inactive' },
    ]);
    assert.deepEqual(
        [a.opening.length, a.joins.length, a.exits.length, a.exits[0].exitType, a.closing.length, a.missing],
        [1, 1, 1, 'resignation', 1, 1],
    );
});

test('one transfer produces both directions and ignores same-branch and subsequent month changes', () => {
    const rows = [
        {
            ...employee,
            employee_movements: [
                move('2026-10-01', 'A', 'A'),
                move('2026-10-15', 'A', 'B'),
                move('2026-11-01', 'B', 'A'),
            ],
        },
    ];
    const [a, b] = october(rows);
    assert.deepEqual([a.opening.length, a.outgoing.length, a.closing.length], [1, 1, 0]);
    assert.deepEqual([b.opening.length, b.incoming.length, b.closing.length], [0, 1, 1]);
    assert.equal(a.exits.length + b.joins.length, 0);
    const scoped = october(rows, 'B');
    assert.equal(scoped.length, 1);
    assert.equal(scoped[0].incoming[0].name, null);
    for (const item of [a.outgoing[0], b.incoming[0]]) {
        assert.deepEqual([item.fromBranch, item.toBranch], ['A', 'B']);
    }
    assert.equal(scoped[0].incoming[0].fromBranch, undefined);
    assert.equal(scoped[0].incoming[0].toBranch, undefined);
});

test('assigns an exit after a transfer to the receiving branch', () => {
    const [a, b] = october([
        {
            ...employee,
            branch_id: 'B',
            employee_movements: [move('2026-10-02', 'A', 'B')],
            employee_exits: [exit('2026-10-08')],
        },
    ]);
    assert.equal(a.exits.length, 0);
    assert.equal(b.exits.length, 1);
    assert.equal(b.closing.length, 0);
});

test('all effective exits count once and restricted details omit exit types', () => {
    const rows = ['Fail Probation', 'Resignation', 'Termination', 'Contract Expiration'].map((exit_type) => ({
        ...employee,
        employee_exits: [{ ...exit('2026-10-10'), exit_type }],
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

test('period covers the full month, handles leap years and rejects invalid months', () => {
    const today = '2026-12-22';
    assert.equal(reportPeriod(undefined, today).end.toISOString().slice(0, 10), '2026-12-31');
    assert.equal(reportPeriod('2024-02', today).end.toISOString().slice(0, 10), '2024-02-29');
    for (const month of ['2027-01', '2026-13', '2026-1', ['2026-01']]) {
        assert.throws(() => reportPeriod(month, today), /current or past/);
    }
});

test('later transfers recover historical ownership without adding movement counts', () => {
    const [a, b] = october([{ ...employee, branch_id: 'B', employee_movements: [move('2026-11-01', 'A', 'B')] }]);
    assert.equal(a.opening.length, 1);
    assert.equal(a.closing.length, 1);
    assert.equal(a.closing[0].isTransferIn, undefined);
    assert.equal(a.outgoing.length + b.incoming.length + b.closing.length, 0);
});

test('a join, two transfers and a same-day exit reconcile in every branch', () => {
    const columns = october([
        {
            ...employee,
            join_date: new Date('2026-10-02'),
            employee_movements: [move('2026-10-04', 'A', 'B'), move('2026-10-06', 'B', 'A')],
            employee_exits: [exit('2026-10-06'), exit('2026-10-09')],
        },
    ]);
    assert.equal(columns[0].exits.length, 1);
    for (const c of columns) {
        assert.equal(c.incoming.length, 1);
        assert.equal(c.outgoing.length, 1);
        assert.equal(
            c.opening.length + c.joins.length + c.incoming.length - c.outgoing.length - c.exits.length,
            c.closing.length,
        );
    }
});

test('ending headcount marks new hires and transfers independently', () => {
    const transfer = { ...employee, branch_id: 'B', employee_movements: [move('2026-10-15', 'A', 'B')] };
    const rows = [
        transfer,
        { ...transfer, join_date: new Date('2026-10-01') },
        { ...employee, join_date: new Date('2026-10-31') },
    ];
    const [a, b] = october(rows);
    assert.equal(a.closing[0].isNewJoin, true);
    assert.equal(b.closing[0].isNewJoin, undefined);
    assert.equal(b.closing[1].isNewJoin, true);
    assert.equal(a.closing[0].isTransferIn, undefined);
    assert.equal(b.closing[0].isTransferIn, true);
    assert.equal(b.closing[1].isTransferIn, true);
    const restricted = october(rows, 'B')[0].closing[1];
    assert.equal(restricted.isNewJoin, undefined);
    assert.equal(restricted.isTransferIn, undefined);
});

test('employee details distinguish join and transfer dates and require both permissions for pay', () => {
    const row = {
        ...employee,
        branch_id: 'B',
        employee_movements: [move('2026-10-02', 'A', 'B')],
        role: 'Analyst',
        work_locations: { name: 'HQ' },
        contract_rate: new Prisma.Decimal('300.15'),
        allowance: '25.05',
    };
    function incoming(people: boolean, payroll: boolean, allowance = row.allowance) {
        return calculateTurnover(
            [{ ...row, allowance }],
            [{ id: 'B', name: 'B' }],
            new Date('2026-10-01'),
            new Date('2026-10-31'),
            'B',
            () => people,
            () => payroll,
        )[0].incoming[0];
    }
    const item = incoming(true, true);
    assert.equal(item.name, 'Test Dara');
    assert.equal(item.date, '2026-10-02');
    assert.equal(item.profile?.joinDate, '2026-09-01');
    assert.equal(item.profile?.position, 'Analyst');
    assert.equal(item.profile?.site, 'HQ');
    assert.equal(item.profile?.pay?.amount, '325.20');
    assert.equal(incoming(true, true, 'Travel').profile?.pay?.amount, null);
    assert.equal(incoming(true, false).profile?.pay, undefined);
    assert.equal(incoming(false, true).profile, undefined);
});
