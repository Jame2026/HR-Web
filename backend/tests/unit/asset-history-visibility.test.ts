import assert from 'node:assert/strict';
import test from 'node:test';
import { includeVisibleAssetCorrections } from '../../modules/it-management/assets/services/asset-history-visibility.js';

test('a scoped manager sees revisions of an authorized source regardless of correction BU', () => {
    const source = { id: 'source', entity_id: 'asset', entity_type: 'it_asset', branch_id: 'B' };
    const correction = { id: 'edit', entity_id: source.id, entity_type: 'it_asset_record', branch_id: 'C' };
    const hidden = { id: 'hidden', entity_id: 'other-source', entity_type: 'it_asset_record', branch_id: 'C' };
    assert.deepEqual(includeVisibleAssetCorrections([source, correction, hidden], [source]), [source, correction]);
    assert.deepEqual(includeVisibleAssetCorrections([source, correction, hidden], []), []);
});
