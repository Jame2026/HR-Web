import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(
    new URL('../src/features/it-assets-tools/it/components/history/assetHistoryRows.ts', import.meta.url),
    'utf8',
);
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
const rowsModule = import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const asset = {
    id: 'asset',
    name: 'Renamed laptop',
    asset_tag: 'NEW-TAG',
    serial_number: 'NEW-SERIAL',
    category: 'New category',
    condition: 'Damaged',
    site: 'New site',
};
const event = {
    id: 'assign',
    entity_id: 'asset',
    action: 'Assigned',
    created_at: '2026-11-20T12:00:00Z',
    actor_name: 'Manager',
    description: 'Original assignment',
    metadata: {
        asset_name: 'Original laptop',
        asset_tag: 'OLD-TAG',
        serial_number: 'OLD-SERIAL',
        asset_category: 'Original category',
        asset_category_type: 'Hardware',
        condition: 'New',
        site: 'Original site',
        effective_date: '2026-10-01',
        remark: 'Handover',
    },
};

test('history snapshots survive changes and deletion of the current inventory asset', async () => {
    const { buildAssetHistoryRows } = await rowsModule;
    for (const assets of [[asset], []]) {
        const [row] = buildAssetHistoryRows([event], assets, []);
        assert.equal(row.name, 'Original laptop');
        assert.equal(row.category, 'Original category');
        assert.equal(row.categoryType, 'Hardware');
        assert.equal(row.tag, 'OLD-TAG');
        assert.equal(row.serialNumber, 'OLD-SERIAL');
        assert.equal(row.condition, 'New');
        assert.equal(row.site, 'Original site');
        assert.equal(row.date, '2026-10-01');
    }
});

test('record corrections resolve asset identity through the original event and preserve original history', async () => {
    const { buildAssetHistoryRows } = await rowsModule;
    const update = {
        id: 'edit',
        entity_id: 'assign',
        action: 'Record Updated',
        created_at: '2026-11-20T12:00:00Z',
        actor_name: 'Reviewer',
        metadata: {
            record_id: 'assign',
            previous_revision: 'assign',
            effective_date: '2026-10-02',
            remark: 'Corrected handover',
        },
    };
    const rows = buildAssetHistoryRows([event, update], [], []);
    assert.equal(rows[0].date, '2026-10-01');
    assert.equal(rows[0].remark, 'Handover');
    assert.equal(rows[1].name, 'Original laptop');
    assert.equal(rows[1].serialNumber, 'OLD-SERIAL');
    assert.equal(rows[1].date, new Date(update.created_at).toLocaleDateString('en-CA'));
    assert.equal(rows[1].remark, 'Corrected handover');
    assert.equal(rows[1].effectiveDate, '2026-10-02');
    assert.equal(rows[1].actor, 'Reviewer');
});

test('a deleted record resolves the corrected state from its own revision ancestry', async () => {
    const { buildAssetHistoryRows } = await rowsModule;
    const update = {
        id: 'edit',
        entity_id: 'assign',
        action: 'Record Updated',
        created_at: '2026-11-20T12:00:00Z',
        metadata: {
            record_id: 'assign',
            previous_revision: 'assign',
            effective_date: '2026-10-02',
            remark: 'Correction',
        },
    };
    const removed = {
        id: 'deleted',
        entity_id: 'assign',
        action: 'Record Deleted',
        created_at: '2026-11-21T12:00:00Z',
        description: 'Assignment record deleted',
        metadata: { record_id: 'assign', previous_revision: 'edit' },
    };
    const [row] = buildAssetHistoryRows([removed, event, update], [], []);
    assert.equal(row.name, 'Original laptop');
    assert.equal(row.effectiveDate, '2026-10-02');
    assert.equal(row.remark, 'Assignment record deleted');
});

test('explicit unknown snapshots remain unknown, while older missing fields use actual reference data', async () => {
    const { buildAssetHistoryRows } = await rowsModule;
    const [unknown, legacy] = buildAssetHistoryRows(
        [
            {
                ...event,
                metadata: { ...event.metadata, serial_number: null, asset_category_type: null, condition: null },
            },
            { ...event, id: 'legacy', metadata: { asset_name: 'Legacy laptop', assigned_at: '2025-02-01T12:00:00Z' } },
        ],
        [asset],
        [{ name: 'New category', subType: 'Current hardware' }],
    );
    assert.equal(unknown.serialNumber, '');
    assert.equal(unknown.categoryType, '');
    assert.equal(unknown.condition, '');
    assert.equal(legacy.serialNumber, 'NEW-SERIAL');
    assert.equal(legacy.categoryType, 'Current hardware');
    assert.equal(legacy.date, new Date('2025-02-01T12:00:00Z').toLocaleDateString('en-CA'));
});
