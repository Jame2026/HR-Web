import assert from 'node:assert/strict';
import test from 'node:test';

let rows: { deleted_at: Date | null }[] = [];
(globalThis as unknown as { prisma: unknown }).prisma = {
  user_role_assignments: { findMany: async () => rows },
};
const { isAccessRemoved } = await import('../../../modules/auth/services/removed-access.js');
const { storageDownloadParams } = await import('../../../utils/storage-key.js');

test('only an account whose every role was removed is refused', async () => {
  const removed = { deleted_at: new Date() };
  const live = { deleted_at: null };
  for (const [assigned, expected] of [[[], false], [[live], false], [[removed, live], false], [[removed], true]] as const) {
    rows = [...assigned];
    assert.equal(await isAccessRemoved('user-1', 'a@b.co'), expected);
  }
});

test('uploaded pages download instead of running in the browser', () => {
  for (const key of ['private/x/page.html', 'public/x/icon.svg', 'private/x/noextension']) {
    const params = storageDownloadParams(key);
    assert.equal(params.ResponseContentType, 'application/octet-stream', key);
    assert.match(params.ResponseContentDisposition ?? '', /^attachment/, key);
  }
  assert.deepEqual(storageDownloadParams('public/x/photo.JPG'), { ResponseContentType: 'image/jpeg' });
});
