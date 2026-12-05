import assert from 'node:assert/strict';
import test from 'node:test';
import { movementInDateRange } from '../src/features/it-assets-tools/it/components/movement/movementFilters';
import type { AssetMovement } from '../src/features/it-assets-tools/it/components/movement/assetMovement';

const movement = {
    asset: { created_at: '2026-01-01T08:00:00Z' },
    registration: { created_at: '2026-01-02T08:00:00Z' },
    cycles: [{ assignment: { date: '2026-02-10' }, returned: { date: '2026-03-15' } }],
    unmatchedReturns: [{ date: '2026-04-20' }],
    statusChanges: [{ created_at: '2026-05-01T10:00:00Z', metadata: { effective_date: '2026-05-10' } }],
    activity: [{ created_at: '2026-07-01T10:00:00Z', metadata: {} }],
    pending: { created_at: '2026-06-01T10:00:00Z', metadata: { effective_date: '2026-06-15' } },
} as AssetMovement;

test('movement date range includes registration, assignment, return, transfer and planned effective dates', () => {
    for (const date of ['2026-01-02', '2026-02-10', '2026-03-15', '2026-04-20', '2026-05-10', '2026-06-15']) {
        assert.equal(movementInDateRange(movement, date, date), true, date);
    }
    assert.equal(movementInDateRange(movement, '2026-05-01', '2026-05-01'), false);
    assert.equal(movementInDateRange(movement, '2026-07-01', '2026-07-31'), true);
});

test('open date bounds and assets without history are handled', () => {
    assert.equal(movementInDateRange(movement, '', ''), true);
    assert.equal(movementInDateRange(movement, '2026-06-15', ''), true);
    assert.equal(movementInDateRange(movement, '', '2026-01-02'), true);
    const noHistory = { asset: movement.asset, cycles: [], unmatchedReturns: [], statusChanges: [], activity: [] } as unknown as AssetMovement;
    assert.equal(movementInDateRange(noHistory, '2026-01-01', '2026-01-01'), true);
    assert.equal(movementInDateRange(noHistory, '2026-02-01', ''), false);
});
