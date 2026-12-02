import assert from 'node:assert/strict';
import test from 'node:test';
import { getStorageScopeSegments, physicalStorageKey } from '../../utils/storage-key.js';

const prefixes = { privatePrefix: 'private/', publicPrefix: 'public/' };

test('production module paths round-trip to their authorization scopes', () => {
  for (const [logical, physical] of [
    ['documents/assets/inventory-documents/receipt.pdf', 'private/it-assets-docs/inventory-documents/receipt.pdf'],
    ['documents/candidates/offers/offer.pdf', 'private/offer-letters/offer.pdf'],
    ['documents/employees/nssf/member.pdf', 'private/nssf/member.pdf'],
    ['documents/time-requests/attachments/proof.pdf', 'private/attendance/attachments/proof.pdf'],
    ['avatars/candidates/person/photo.png', 'public/recruitment/person/photo.png'],
    ['avatars/assets/inventory-photos/photo.png', 'public/it-assets/inventory-photos/photo.png'],
  ]) {
    assert.equal(physicalStorageKey(logical, prefixes), physical);
    assert.deepEqual(getStorageScopeSegments(physical), getStorageScopeSegments(logical));
  }
});

test('existing private documents and image group paths keep their feature scope', () => {
  for (const key of ['documents/employees/person/file.pdf', 'avatars/candidates/person/photo.png']) {
    assert.deepEqual(getStorageScopeSegments(`private/${key}`), getStorageScopeSegments(key));
  }
});

test('non-MinIO uploads retain their logical keys', () => {
  assert.equal(physicalStorageKey('documents/assets/file.pdf', { privatePrefix: '', publicPrefix: '' }), 'documents/assets/file.pdf');
});

test('already stored paths remain unchanged and public profile avatars retain their scope', () => {
  assert.equal(physicalStorageKey('private/missions/file.pdf', prefixes), 'private/missions/file.pdf');
  assert.deepEqual(getStorageScopeSegments('public/avatars/employee/photo.png'), ['avatars', 'employee', 'photo.png']);
});
