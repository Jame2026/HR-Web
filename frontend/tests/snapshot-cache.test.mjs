import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

function load() {
  const source = readFileSync(new URL('../src/shared/lib/snapshotCache.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const session = { stored: {}, listener: () => {}, storage: () => {} };
  const require = () => ({ getStoredSession: () => session.stored, subscribeSession: fn => { session.listener = fn; } });
  const window = { addEventListener: (_type, fn) => { session.storage = fn; } };
  const exports = {};
  new Function('exports', 'require', 'window', outputText)(exports, require, window);
  return { cache: exports, session };
}

test('snapshots are separated by user, role and scope and expire after five minutes', t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { cache } = load();
  const key = cache.snapshotKey('admin', 'u1', 1, 'a');
  cache.snapshotWriter(key)('data');
  assert.equal(cache.readSnapshot(key), 'data');
  for (const other of [['admin', 'u2', 1, 'a'], ['admin', 'u1', 2, 'a'], ['admin', 'u1', 1, 'b']]) {
    assert.equal(cache.readSnapshot(cache.snapshotKey(...other)), undefined);
  }
  t.mock.timers.tick(cache.SNAPSHOT_MAX_AGE_MS + 1);
  assert.equal(cache.readSnapshot(key), undefined);
});

test('sign-out and cross-tab changes clear and block late writes; token refresh does not', () => {
  const { cache, session } = load();
  const save = cache.snapshotWriter('k');
  save(1);
  session.listener();
  session.storage({ key: 'theme' });
  assert.equal(cache.readSnapshot('k'), 1);
  for (const clear of [() => { session.stored = null; session.listener(); }, () => session.storage({ key: 'access_token' })]) {
    const late = cache.snapshotWriter('k');
    clear();
    late(2);
    assert.equal(cache.readSnapshot('k'), undefined);
  }
});
