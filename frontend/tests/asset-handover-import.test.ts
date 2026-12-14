import assert from 'node:assert/strict';
import test from 'node:test';
import {
    ASSIGNMENT_COLUMNS,
    RETURN_COLUMNS,
    assignmentBatches,
    parseAssignmentImport,
    parseReturnImport,
    returnBatches,
} from '../src/features/it-assets-tools/it/components/assignments/importAssignments';
import { buildAssetMovements } from '../src/features/it-assets-tools/it/components/movement/assetMovement';
import { MOVEMENT_EXPORT_COLUMNS, movementExportRows } from '../src/features/it-assets-tools/it/components/movement/movementExport';
import { buildMovementXlsx } from '../src/features/it-assets-tools/it/components/movement/movementExportXlsx';
import { parseMovementImport } from '../src/features/it-assets-tools/it/components/movement/importMovements';
import { readAssetImportFile } from '../src/features/it-assets-tools/it/readAssetImportFile';
import type { AssetHistoryEvent, Branch, Employee, ITAsset } from '../src/features/it-assets-tools/it/types';
import { WARRANTY_MONTHS_HEADER } from '../src/features/it-assets-tools/it/warrantyDates';

const employees = [
    { id: 'e1', employee_code: 'EMP001', first_name: 'Dararithy', last_name: 'Thorng', department: 'HR & ADMIN' },
    { id: 'e2', employee_code: 'EMP002', first_name: 'Vanna', last_name: 'Kim', department: 'IT' },
] as unknown as Employee[];
const branches: Branch[] = [{ id: 'b1', name: 'UNI Holding' }, { id: 'b2', name: 'OPS Solutions' }, { id: 'b3', name: 'Pinex Agro' }];
const asset = (values: Partial<ITAsset>) => ({
    name: 'MacBook Air 14-inch', branch_model: 'MacBook Air 14-inch', category: 'Laptop', type: 'Equipment',
    serial_number: 'PC-1', condition: 'New', status: 'inventory', employee_id: null, branch_id: 'b1', site: 'UNI Building',
    ...values,
}) as ITAsset;
const sheet = (columns: readonly string[], rows: Array<Record<string, unknown>>) =>
    [[...columns], ...rows.map((row) => columns.map((column) => row[column] ?? ''))];

test('Assignment export columns import back with Assign For, Return Due Date and Assign Note', () => {
    const assets = [asset({ id: 'a1', asset_tag: 'IT-001' }), asset({ id: 'a2', asset_tag: 'IT-002' })];
    const { rows, errors } = parseAssignmentImport(sheet(ASSIGNMENT_COLUMNS, [
        { ID: 'EMP001', 'Asset Tag': 'IT-001', 'Date Assign': '10-12-2026', 'Assign For': 'Half Day', 'Return Due Date': '31-12-2026', Remark: 'r', 'Assign Note': 'Good' },
        { ID: 'EMP001', 'Asset Tag': 'IT-002', 'Date Assign': '2026-12-10', 'Assign For': 'Full Day', 'Return Due Date': 'Never', Remark: '' },
    ]), employees, assets);
    assert.deepEqual(errors, []);
    assert.deepEqual(assignmentBatches(rows), [{
        employee_id: 'e1',
        assignments: [
            { asset_id: 'a1', date: '2026-12-10', remark: 'r', assign_for: 'Half Day', to_date_never: false, to_date: '2026-12-31', assign_note: 'Good' },
            { asset_id: 'a2', date: '2026-12-10', remark: 'Asset assigned', assign_for: 'Full Day', to_date_never: true, to_date: null },
        ],
    }]);
});

test('Assignment import rejects assigned assets, bad due dates and unknown employees', () => {
    const assets = [asset({ id: 'a1', asset_tag: 'IT-001', status: 'active', employee_id: 'e2' }), asset({ id: 'a2', asset_tag: 'IT-002' })];
    const { errors } = parseAssignmentImport(sheet(ASSIGNMENT_COLUMNS, [
        { ID: 'EMP001', 'Asset Tag': 'IT-001', 'Date Assign': '10-12-2026' },
        { ID: 'EMP001', 'Asset Tag': 'IT-002', 'Date Assign': '10-12-2026', 'Return Due Date': '01-12-2026' },
        { ID: 'EMP404', 'Asset Tag': 'IT-002', 'Date Assign': '10-12-2026' },
    ]), employees, assets);
    assert.deepEqual(errors, [
        'Row 2: Asset "IT-001" is not available to assign.',
        'Row 3: Return Due Date must be on or after Date Assign.',
        'Row 4: No employee with ID "EMP404" in this business unit.',
    ]);
});

test('Return export columns (Date Assign then Date Return) import back as one return request', () => {
    assert.deepEqual(RETURN_COLUMNS.slice(7, 9), ['Date Assign', 'Date Return']);
    const assets = [
        asset({ id: 'a1', asset_tag: 'IT-001', status: 'active', employee_id: 'e1' }),
        asset({ id: 'a2', asset_tag: 'IT-002', status: 'active', employee_id: 'e1' }),
    ];
    const open = { a1: { id: '11111111-1111-4111-8111-111111111111', date: '2026-11-01' }, a2: { id: '22222222-2222-4222-8222-222222222222', date: '2026-11-01' } };
    const { rows, errors } = parseReturnImport(sheet(RETURN_COLUMNS, [
        // Date Assign is for reading only: junk there must not matter.
        { ID: 'EMP001', 'Asset Tag': 'IT-001', 'Date Assign': 'x', 'Date Return': '10-12-2026', 'Return Note': 'ok' },
        { ID: 'EMP001', 'Asset Tag': 'IT-002', 'Date Assign': 'x', 'Date Return': '2026-12-10' },
    ]), employees, assets, (id) => open[id as 'a1' | 'a2']);
    assert.deepEqual(errors, []);
    assert.deepEqual(returnBatches(rows), [{
        employee_id: 'e1', date: '2026-12-10', remark: 'Asset returned',
        assets: [
            { asset_id: 'a1', expected_assignment_id: open.a1.id, return_note: 'ok' },
            { asset_id: 'a2', expected_assignment_id: open.a2.id },
        ],
    }]);
});

test('Return import rejects wrong holder, unassigned assets and dates before the assignment', () => {
    const assets = [
        asset({ id: 'a1', asset_tag: 'IT-001', status: 'active', employee_id: 'e1' }),
        asset({ id: 'a3', asset_tag: 'IT-003' }),
    ];
    const { errors } = parseReturnImport(sheet(RETURN_COLUMNS, [
        { ID: 'EMP002', 'Asset Tag': 'IT-001', 'Date Return': '10-12-2026' },
        { ID: 'EMP001', 'Asset Tag': 'IT-003', 'Date Return': '10-12-2026' },
        { ID: 'EMP001', 'Asset Tag': 'IT-001', 'Date Return': '01-10-2026' },
    ]), employees, assets, () => ({ id: '11111111-1111-4111-8111-111111111111', date: '2026-11-01' }));
    assert.deepEqual(errors, [
        'Row 2: Asset "IT-001" is not assigned to employee EMP002.',
        'Row 3: Asset "IT-003" is not assigned, so it cannot be returned.',
        'Row 4: Date Return must be on or after the assign date.',
    ]);
});

// Register → Transfer → Assign → Return → Transfer, as the history stores it.
const laptop = asset({ id: 'a1', asset_tag: 'LAP-SET-0002', branch_id: 'b3', site: 'KampongThom', condition: 'Good', created_at: '2026-11-01T02:00:00Z', branches: { name: 'Pinex Agro' } });
const event = (id: string, action: string, at: string, metadata: AssetHistoryEvent['metadata']) =>
    ({ id, entity_id: 'a1', action, created_at: at, actor_name: 'tester', description: null, metadata }) as AssetHistoryEvent;
const history = [
    event('h1', 'Created', '2026-11-01T02:00:00Z', { asset_branch_name: 'UNI Holding', site: 'UNI Building', condition: 'New', remark: 'New purchase' }),
    event('h2', 'Status Change', '2026-11-03T02:00:00Z', { status_type: 'Transfer', from_branch_name: 'UNI Holding', from_site: 'UNI Building', to_branch_name: 'OPS Solutions', to_site: 'OPS Site', effective_date: '2026-11-03', remark: 'For OPS team' }),
    event('h3', 'Assigned', '2026-11-05T02:00:00Z', { assignment_id: 'as1', employee_id: 'e1', employee_name: 'Thorng Dararithy', employee_code: 'EMP001', department: 'HR & ADMIN', effective_date: '2026-11-05', assigned_at: '2026-11-05', remark: 'remark after assign', assign_note: 'assign note assign', condition: 'New' }),
    event('h4', 'Returned', '2026-12-01T02:00:00Z', { assignment_id: 'as1', employee_id: 'e1', employee_name: 'Thorng Dararithy', employee_code: 'EMP001', department: 'HR & ADMIN', effective_date: '2026-12-01', remark: 'Charger returned', return_note: 'Good', condition: 'Good' }),
    event('h5', 'Status Change', '2026-12-07T02:00:00Z', { status_type: 'Transfer', from_branch_name: 'OPS Solutions', from_site: 'OPS Site', to_branch_name: 'Pinex Agro', to_site: 'KampongThom', effective_date: '2026-12-07', remark: 'Back to Pinex' }),
];
const exported = () => movementExportRows(buildAssetMovements([laptop], history, employees), history, employees, branches);

test('Movement export: one row per event, newest first, with the place and dates of that time', () => {
    const rows = exported();
    assert.equal(MOVEMENT_EXPORT_COLUMNS.length, 25);
    assert.ok(ASSIGNMENT_COLUMNS.includes(WARRANTY_MONTHS_HEADER));
    assert.ok(RETURN_COLUMNS.includes(WARRANTY_MONTHS_HEADER));
    for (const removed of ['Status', 'Recorded By', 'Item Count', 'Assign For', 'Return Due Date', 'Note'])
        assert.ok(!(MOVEMENT_EXPORT_COLUMNS as readonly string[]).includes(removed), `${removed} is not exported`);
    assert.deepEqual(rows.map(({ kind, row }) => [kind, row.Date, row.Movement, row.From, row.To, row.ID, row['Business Unit'], row.Location, row['Assign Date'], row['Return Date']]), [
        ['transfer', '07-12-2026', 'Transfer', 'OPS Solutions · OPS Site', 'Pinex Agro · KampongThom', '', 'Pinex Agro', 'KampongThom', '', ''],
        ['return', '01-12-2026', 'Returned', 'Thorng Dararithy', 'Inventory · OPS Site', 'EMP001', 'OPS Solutions', 'OPS Site', '05-11-2026', '01-12-2026'],
        ['assign', '05-11-2026', 'Assigned', 'Inventory · OPS Site', 'Thorng Dararithy', 'EMP001', 'OPS Solutions', 'OPS Site', '05-11-2026', '01-12-2026'],
        ['transfer', '03-11-2026', 'Transfer', 'UNI Holding · UNI Building', 'OPS Solutions · OPS Site', '', 'OPS Solutions', 'OPS Site', '', ''],
        ['register', '01-11-2026', 'Registered', '—', 'Inventory · UNI Building', '', 'UNI Holding', 'UNI Building', '', ''],
    ]);
    // Remark and Condition Note stay in separate columns.
    assert.deepEqual([rows[2].row.Remark, rows[2].row['Condition Note']], ['remark after assign', 'assign note assign']);
    // A date filter keeps only the events in range.
    assert.deepEqual(movementExportRows(buildAssetMovements([laptop], history, employees), history, employees, branches, '2026-11-02', '2026-11-30')
        .map(({ row }) => row.Movement), ['Assigned', 'Transfer']);
});

test('Movement Excel file: grey header, one-line rows, only the Movement text coloured', async () => {
    const covered = { ...laptop, warranty_years: 0, warranty_from: '2026-12-14', warranty_to: '2027-01-13' };
    const rows = movementExportRows(buildAssetMovements([covered], history, employees), history, employees, branches);
    const bytes = buildMovementXlsx(rows);
    const file = await readAssetImportFile(bytes);
    assert.deepEqual(file.data[0], [...MOVEMENT_EXPORT_COLUMNS]);
    assert.equal(file.data.length, 6);
    assert.equal(rows[0].row[WARRANTY_MONTHS_HEADER], 1);
    assert.equal(file.data[1][file.data[0].indexOf(WARRANTY_MONTHS_HEADER)], '1');
    const { parseZipEntries } = await import('../src/lib/xlsx-zip');
    const zip = await parseZipEntries(bytes);
    const styles = new TextDecoder().decode(zip['xl/styles.xml']);
    const sheet1 = new TextDecoder().decode(zip['xl/worksheets/sheet1.xml']);
    assert.ok(styles.includes('<fgColor rgb="FF808080"/>'), 'header is grey 50%');
    assert.equal((styles.match(/patternType="solid"/g) || []).length, 1, 'only the header has a fill');
    assert.ok(!styles.includes('wrapText'), 'no wrapped cells');
    assert.equal((sheet1.match(/<row r="\d+" ht="20" customHeight="1">/g) || []).length, 5, 'every data row has the same height');
});

test('Movement export imports back into a freshly registered asset in date order', async () => {
    const file = await readAssetImportFile(buildMovementXlsx(exported()));
    const fresh = asset({ id: 'a1', asset_tag: 'LAP-SET-0002', branch_id: 'b1', site: 'UNI Building' });
    const { rows, errors, skipped } = parseMovementImport(file.data, {
        employees, assets: [fresh], branches, statusTypes: [{ id: 't1', name: 'Transfer', status: 'Active' }], date1904: file.date1904,
    });
    assert.deepEqual(errors, []);
    assert.equal(skipped, 1);
    assert.deepEqual(rows.map((row) => [row.date, row.kind, row.branch?.name ?? row.employee?.employee_code, row.site ?? '', row.note]), [
        ['2026-11-03', 'transfer', 'OPS Solutions', 'OPS Site', ''],
        ['2026-11-05', 'assign', 'EMP001', '', 'assign note assign'],
        ['2026-12-01', 'return', 'EMP001', '', 'Good'],
        ['2026-12-07', 'transfer', 'Pinex Agro', 'KampongThom', ''],
    ]);
    assert.equal(rows[0].typeId, 't1');
});

test('Movement import checks each row against the asset as earlier rows leave it', () => {
    const fresh = asset({ id: 'a1', asset_tag: 'LAP-SET-0002', branch_id: 'b1', site: 'UNI Building' });
    const statusTypes = [{ id: 't1', name: 'Transfer', status: 'Active' }, { id: 't2', name: 'Old type', status: 'Inactive' }];
    const { errors } = parseMovementImport(sheet(MOVEMENT_EXPORT_COLUMNS, [
        { Date: '02-11-2026', Movement: 'Returned', 'Asset Tag': 'LAP-SET-0002', ID: 'EMP001' },
        { Date: '02-11-2026', Movement: 'Transfer', 'Asset Tag': 'LAP-SET-0002', 'Business Unit': 'UNI Holding', Location: 'UNI Building' },
        { Date: '02-11-2026', Movement: 'Old type', 'Asset Tag': 'LAP-SET-0002', 'Business Unit': 'Pinex Agro', Location: 'X' },
        { Date: '02-11-2026', Movement: 'Assigned', 'Asset Tag': 'NOPE', ID: 'EMP001' },
        { Date: 'bad', Movement: 'Assigned', 'Asset Tag': 'LAP-SET-0002', ID: 'EMP001' },
        { Date: '03-11-2026', Movement: 'Assigned', 'Asset Tag': 'LAP-SET-0002', ID: 'EMP001' },
        { Date: '04-11-2026', Movement: 'Assigned', 'Asset Tag': 'LAP-SET-0002', ID: 'EMP002' },
        { Date: '05-11-2026', Movement: 'Transfer', 'Asset Tag': 'LAP-SET-0002', 'Business Unit': 'Nowhere', Location: 'X' },
    ]), { employees, assets: [fresh], branches, statusTypes });
    assert.deepEqual(errors, [
        'Row 2: Asset "LAP-SET-0002" is not assigned to employee EMP001 on 2026-11-02.',
        'Row 3: Asset "LAP-SET-0002" is already at UNI Holding · UNI Building. Choose a different business unit or location.',
        'Row 4: Movement "Old type" cannot be imported. Use Assigned, Returned or a change status type (Transfer).',
        'Row 5: No asset with tag "NOPE".',
        'Row 6: Date must be a valid date (DD-MM-YYYY or YYYY-MM-DD).',
        'Row 8: Asset "LAP-SET-0002" is not available to assign on 2026-11-04.',
        'Row 9: No business unit named "Nowhere".',
    ]);
});
