import assert from 'node:assert/strict';
import test from 'node:test';
import type { audit_logs, Prisma } from '@prisma/client';
import { withAssignmentRecords } from '../../modules/it-management/reporting/services/asset-assignment-history.js';

test('assignment enrichment queries only authorized events and preserves audit snapshots', async () => {
    const metadata = { assign_note: 'Original snapshot' };
    const history = [
        { id: 'assigned', action: 'Assigned', metadata },
        { id: 'returned', action: 'Returned', metadata: { return_note: 'Original return' } },
        { id: 'created', action: 'Created', metadata: {} },
    ] as audit_logs[];
    const client = { it_asset_assignments: { findMany: async ({ where }: any) => {
        assert.deepEqual(where.OR, [
            { assignment_event_id: { in: ['assigned', 'returned'] } },
            { return_event_id: { in: ['assigned', 'returned'] } },
        ]);
        return [{ id: 'cycle', assigned_at: new Date('2026-12-01'), returned_at: new Date('2026-12-05'),
            assignment_event_id: 'assigned', return_event_id: 'returned', assign_note: '', return_note: 'Verified return' }];
    } } } as unknown as Prisma.TransactionClient;
    const result = await withAssignmentRecords(client, history);
    assert.equal(result[0].assignment_record?.assign_note, '');
    assert.equal(result[0].assignment_record?.effective_date, '2026-12-01');
    assert.equal(result[1].assignment_record?.return_note, 'Verified return');
    assert.equal(result[1].assignment_record?.effective_date, '2026-12-05');
    assert.equal(result[2].assignment_record, undefined);
    assert.equal(history[0].metadata, metadata);
    assert.equal(metadata.assign_note, 'Original snapshot');
});
