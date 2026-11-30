import assert from 'node:assert/strict';
import test from 'node:test';
import { getStorageScopeSegments } from '../../utils/storage-key.js';

test('strips the file-type category so guards read the feature path', () => {
  assert.deepEqual(getStorageScopeSegments('documents/employees/123/documents/cv.pdf'), ['employees', '123', 'documents', 'cv.pdf']);
  assert.deepEqual(getStorageScopeSegments('avatars/avatars/account-id/photo.jpg'), ['avatars', 'account-id', 'photo.jpg']);
});

test('strips the MinIO private root before the category', () => {
  assert.deepEqual(getStorageScopeSegments('private/documents/employees/123/documents/cv.pdf'), ['employees', '123', 'documents', 'cv.pdf']);
  assert.deepEqual(getStorageScopeSegments('private/avatars/employees/nssf/photo.jpg'), ['employees', 'nssf', 'photo.jpg']);
});

test('strips the MinIO public root and the avatar category', () => {
  // Public avatars are authorized through S3_AVATAR_PREFIX in the avatar guard,
  // so the helper only has to expose the owner folder underneath.
  assert.deepEqual(getStorageScopeSegments('public/avatars/staff--00185/photo.jpg'), ['staff--00185', 'photo.jpg']);
  assert.deepEqual(getStorageScopeSegments('public/it-assets/asset.jpg'), ['it-assets', 'asset.jpg']);
});

test('legacy unrooted keys stay unchanged', () => {
  assert.deepEqual(getStorageScopeSegments('employees/123/resumes/cv.pdf'), ['employees', '123', 'resumes', 'cv.pdf']);
});
