import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(
    new URL('../src/features/it-assets-tools/it/components/assignments/assignmentRecords.ts', import.meta.url),
    'utf8',
);
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const recordsModule = import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const employee = {
    id: 'employee',
    first_name: 'New',
    last_name: 'Name',
    department: 'Current department',
    basic_salary: 99999,
};
const asset = { id: 'asset', name: 'Laptop', asset_tag: 'LAP-001', employee_id: 'employee', status: 'active' };
const assigned = (id = 'a1', cycle = 'cycle1') => ({
    id,
    entity_id: 'asset',
    action: 'Assigned',
    created_at: '2026-01-01T12:00:00Z',
    metadata: {
        assignment_id: cycle,
        assigned_at: '2026-01-01T12:00:00Z',
        employee_id: 'employee',
        employee_name: 'Historical Name',
        department: 'Historical department',
        asset_name: 'Laptop',
    },
});
const returned = {
    id: 'r1',
    entity_id: 'asset',
    action: 'Returned',
    created_at: '2026-01-05T12:00:00Z',
    metadata: { ...assigned().metadata, effective_date: '2026-01-05', remark: 'Receipt' },
};
const correction = (id, record, previous, fields = {}, action = 'Record Updated') => ({
    id,
    entity_id: record,
    action,
    created_at: '2026-01-06T12:00:00Z',
    metadata: { record_id: record, previous_revision: previous, ...fields },
});

test('out-of-order corrections with tied timestamps resolve by revision and preserve employee snapshots', async () => {
    const { buildAssignmentRecords } = await recordsModule;
    const rows = buildAssignmentRecords(
        [{ ...asset, employee_id: null, status: 'inventory' }],
        [
            correction('edit2', 'a1', 'edit1', { remark: 'Final remark' }),
            returned,
            correction('edit1', 'a1', 'a1', { effective_date: '2026-01-02', remark: 'First edit' }),
            assigned(),
        ],
        [employee],
    );
    const assignment = rows.find((row) => row.id === 'a1');
    assert.equal(assignment.date, '2026-01-02');
    assert.equal(assignment.remark, 'Final remark');
    assert.equal(assignment.revision, 'edit2');
    assert.equal(assignment.employeeName, 'Historical Name');
    assert.equal(assignment.department, 'Historical department');
    assert.equal(assignment.status, 'Full Return');
    assert.equal(rows.find((row) => row.id === 'r1').assignedDate, '2026-01-02');
    assert.equal('basic_salary' in assignment, false);
});

test('deleting a return display record preserves completed assignment state', async () => {
    const { buildAssignmentRecords } = await recordsModule;
    const rows = buildAssignmentRecords(
        [{ ...asset, employee_id: null }],
        [assigned(), returned, correction('delete', 'r1', 'r1', {}, 'Record Deleted')],
        [],
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, 'a1');
    assert.equal(rows[0].status, 'Full Return');
    assert.equal(rows[0].currentAsset, undefined);
});

test('registered assets show the latest effective assignment and return dates', async () => {
    const { latestAssetLifecycleDates } = await recordsModule;
    const dates = latestAssetLifecycleDates([
        assigned(),
        correction('assign-edit', 'a1', 'a1', { effective_date: '2026-01-02' }),
        returned,
        { ...returned, id: 'r2', metadata: { effective_date: '2026-01-09' } },
        correction('edit', 'r1', 'r1', { effective_date: '2026-01-07' }),
        correction('delete', 'r2', 'r2', {}, 'Record Deleted'),
        { ...returned, id: 'r3', entity_id: 'other-asset', metadata: null },
        { ...assigned(), id: 'a2', entity_id: 'never-returned' },
    ]);
    assert.equal(dates.assigned.get('asset'), '2026-01-02');
    assert.equal(dates.assigned.has('other-asset'), false);
    assert.equal(dates.returned.get('asset'), '2026-01-07');
    assert.equal(dates.returned.get('other-asset'), '2026-01-05');
    assert.equal(dates.returned.has('never-returned'), false);
});

test('same-employee reassignment connects Return only to the open cycle', async () => {
    const { buildAssignmentRecords } = await recordsModule;
    const rows = buildAssignmentRecords(
        [asset],
        [assigned(), returned, { ...assigned('a2', 'cycle2'), created_at: '2026-02-01T12:00:00Z' }],
        [employee],
    );
    assert.equal(rows.filter((row) => row.currentAsset).length, 1);
    assert.equal(rows.find((row) => row.currentAsset).assignmentId, 'cycle2');
    assert.equal(rows.find((row) => row.id === 'a1').status, 'Full Return');
});

test('legacy assets expose only current ownership, without invented dates or persisted record actions', async () => {
    const { buildAssignmentRecords } = await recordsModule;
    const [row] = buildAssignmentRecords([asset], [], [employee]);
    assert.equal(row.date, '');
    assert.equal(row.assignedDate, '');
    assert.equal(row.sourceId, undefined);
    assert.equal(row.revision, '');
    assert.equal(row.currentAsset.id, asset.id);
});

test('assignment duration and end date survive reload and remain available on return records', async () => {
    const { buildAssignmentRecords } = await recordsModule;
    const schedule = { assign_for: 'Hourly', to_date_never: false, to_date: '2026-01-05' };
    const rows = buildAssignmentRecords(
        [{ ...asset, employee_id: null }],
        [
            { ...assigned(), metadata: { ...assigned().metadata, ...schedule } },
            { ...returned, metadata: { ...returned.metadata, ...schedule } },
        ],
        [],
    );
    assert.equal(rows.length, 2);
    for (const row of rows) {
        assert.equal(row.assignFor, 'Hourly');
        assert.equal(row.toDateNever, false);
        assert.equal(row.toDate, '2026-01-05');
    }
});
