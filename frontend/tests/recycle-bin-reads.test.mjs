import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRecycleBinReads, notifyOrphanedWrite, recycleBinEndpoint } from '../src/features/system-admin-audit/recycle-bin/hooks/recycleBinReads.ts';

test('same-branch reconciliation and refresh cannot reuse a pre-write GET across remounts', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const branch = 'bd264780-ae61-4694-a117-c4c1568e3284';
  const inFlight = new Map();
  const applied = [];
  function get(endpoint) {
    if (!inFlight.has(endpoint)) inFlight.set(endpoint, Promise.withResolvers());
    return inFlight.get(endpoint).promise;
  }
  const read = async (silent, isCurrent) => {
    const snapshot = await get(recycleBinEndpoint(branch));
    if (isCurrent()) applied.push(snapshot);
  };

  const reads = createRecycleBinReads(read);
  const initial = reads.loadItems();
  assert.deepEqual([...inFlight.keys()], [`/recycle-bin?branchId=${branch}`]);
  assert.equal(recycleBinEndpoint(), '/recycle-bin');

  reads.reconcile();
  t.mock.timers.tick(750);
  assert.equal(inFlight.size, 2, 'silent read needs a fresh GET');
  reads.reconcile();
  const refresh = reads.loadItems();
  assert.equal(inFlight.size, 3, 'refresh during debounce needs a fresh GET');
  const endpoint = recycleBinEndpoint(branch);
  assert.equal(endpoint, `/recycle-bin?branchId=${branch}&generation=2`);
  assert.equal(recycleBinEndpoint(), '/recycle-bin?generation=2');

  reads.invalidate();
  const remount = createRecycleBinReads(read).loadItems();
  assert.equal(recycleBinEndpoint(branch), endpoint);
  assert.equal(inFlight.size, 3, 'same-generation GETs still deduplicate');
  const [old, intermediate, latest] = inFlight.values();
  latest.resolve('current');
  await Promise.all([refresh, remount]);
  intermediate.resolve('intermediate');
  old.resolve('old');
  await initial;
  assert.deepEqual(applied, ['current']);
});

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  const reads = createRecycleBinReads(async (silent, isCurrent) => {
    requests.push({ silent, isCurrent });
  });
  return { reads, requests };
}

test('confirmed writes invalidate older snapshots immediately and coalesce into one silent read', t => {
  const { reads, requests } = setup(t);
  void reads.loadItems();
  reads.reconcile();
  assert.equal(requests[0].isCurrent(), false);
  t.mock.timers.tick(500);
  reads.reconcile();
  t.mock.timers.tick(500);
  assert.equal(requests.length, 1);
  t.mock.timers.tick(500);
  assert.deepEqual(requests.map(r => r.silent), [false, true]);
  assert.equal(requests[1].isCurrent(), true);
  reads.reconcile();
  assert.equal(requests[1].isCurrent(), false);
});

test('manual refresh replaces pending reconciliation; scope cleanup cancels timers and reads', t => {
  const { reads, requests } = setup(t);
  reads.reconcile();
  void reads.loadItems();
  t.mock.timers.tick(2000);
  assert.deepEqual(requests.map(r => r.silent), [false]);
  reads.invalidate();
  assert.equal(requests[0].isCurrent(), false);
  reads.reconcile();
  reads.invalidate();
  t.mock.timers.tick(2000);
  assert.equal(requests.length, 1);
});

test('remount before write completion replaces the current scope read, even if the replacement fails', async t => {
  const requests = [];
  const applied = [];
  let loading = true;
  function mount(branch) {
    return createRecycleBinReads(async (silent, isCurrent) => {
      const request = Promise.withResolvers();
      requests.push({ ...request, endpoint: recycleBinEndpoint(branch) });
      try {
        const snapshot = await request.promise;
        if (isCurrent()) applied.push(snapshot);
      } catch {
        // Only foreground failures settle the initial loading state.
      }
      if (isCurrent() && !silent) loading = false;
    }).mount();
  }

  const unmount = mount('old');
  const write = Promise.withResolvers();
  const completion = write.promise.then(notifyOrphanedWrite);
  unmount();
  t.after(mount('current'));
  write.resolve();
  await completion;
  assert.equal(requests.length, 3);
  assert.equal(requests[2].endpoint, recycleBinEndpoint('current'));
  assert.notEqual(requests[2].endpoint, requests[1].endpoint);
  requests[0].resolve('old branch');
  requests[1].resolve('pre-write');
  requests[2].reject(new Error('offline'));
  await Promise.allSettled(requests.map(r => r.promise));
  assert.deepEqual(applied, []);
  assert.equal(loading, false);
});
