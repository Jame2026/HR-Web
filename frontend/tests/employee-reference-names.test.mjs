import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

const lists = ['departments', 'divisions', 'positions', 'employee-levels', 'contract-types', 'job-statuses'];
const scope = JSON.stringify(['user', 'hr', 'north', null]);

function compile(path) {
  const source = readFileSync(new URL(`../src/${path}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source.replace('import.meta.env.VITE_API_BASE_URL', 'undefined'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  return new Function('exports', 'require', 'fetch', 'Date', outputText);
}

const clientModule = compile('shared/lib/apiClient');
const namesModule = compile('features/employees-hr/employees/hooks/employeeReferenceNames');
const rows = name => Response.json({ data: [{ name }] });

function setup() {
  let now = 0;
  let session = { accessToken: 'first' };
  let notify;
  const client = {};
  const names = {};
  const modules = {
    '@/lib/session': {
      getStoredSession: () => session,
      subscribeSession: listener => { notify = listener; },
    },
    '@/shared/lib/apiClient': client,
  };
  const requests = [];
  const replies = [];
  async function fetch(url, options) {
    requests.push({ url, ...options });
    return replies.shift() ?? rows(`read ${requests.length}`);
  }
  const dependencies = [id => modules[id], fetch, { now: () => now }];
  clientModule(client, ...dependencies);
  namesModule(names, ...dependencies);
  return {
    client, requests, replies,
    load: names.loadEmployeeReferenceNames,
    invalidate: names.invalidateEmployeeReferenceNames,
    read: () => names.loadEmployeeReferenceNames('positions', scope),
    advance(ms) { now += ms; },
    switchSession(next) { session = next; notify(); },
  };
}

test('six reference lists reuse only names, never permission fields or caller edits', async () => {
  const { load, requests, replies } = setup();
  for (const list of lists) {
    replies.push(Response.json({ data: [
      { name: list, permissions: ['edit'], role: 'admin' }, { name: list }, { name: '' }, { name: null },
    ] }));
  }
  const readAll = () => Promise.all(lists.map(list => load(list, scope)));
  for (let pass = 0; pass < 3; pass++) {
    const results = await readAll();
    assert.deepEqual(results, lists.map(list => [list]));
    for (const names of results) names.push('caller edit');
  }
  assert.deepEqual(requests.map(r => [r.method, r.url, r.cache]),
    lists.map(list => ['GET', `/api/v1/reference/${list}`, 'no-store']));
});

test('warm hits do not extend the one-minute TTL', async () => {
  const { read, advance } = setup();
  assert.deepEqual(await read(), ['read 1']);
  advance(59_999);
  assert.deepEqual(await read(), ['read 1']);
  advance(1);
  assert.deepEqual(await read(), ['read 2']);
});

test('a failed read is retried and only the successful result is reused', async () => {
  const { read, replies } = setup();
  replies.push(Response.json({ message: 'unavailable' }, { status: 503 }));
  await assert.rejects(read(), /unavailable/);
  assert.deepEqual(await read(), ['read 2']);
  assert.deepEqual(await read(), ['read 2']);
});

test('session replacement invalidates the same scope; missing session or scope disables reuse', async () => {
  const { read, load, requests, switchSession } = setup();
  await read();
  switchSession({ accessToken: 'second' });
  assert.deepEqual(await read(), ['read 2']);
  assert.equal(requests[1].headers.get('Authorization'), 'Bearer second');
  await load('positions', null);
  assert.deepEqual(await load('positions', null), ['read 4']);
  switchSession(null);
  await read();
  assert.deepEqual(await read(), ['read 6']);
});

for (const [change, next] of [['role', ['user', 'admin', 'north', null]], ['branch', ['user', 'hr', 'south', null]]]) {
  test(`${change} A → B → A neither joins nor caches the old in-flight result`, async () => {
    const { read, load, replies, requests } = setup();
    const pending = Promise.withResolvers();
    replies.push(pending.promise);
    const old = read();
    assert.deepEqual(await load('positions', JSON.stringify(next)), ['read 2']);
    const current = read();
    assert.equal(requests.length, 3);
    assert.deepEqual(await current, ['read 3']);
    pending.resolve(rows('old'));
    assert.deepEqual(await old, ['old']);
    assert.deepEqual(await read(), ['read 3']);
  });
}

test('a response arriving after sign-out is not delivered', async () => {
  const { read, replies, switchSession } = setup();
  const pending = Promise.withResolvers();
  replies.push(pending.promise);
  const old = read();
  switchSession(null);
  pending.resolve(rows('old'));
  assert.deepEqual(await old, []);
});

test('explicit invalidation, used for blocked branches, drops warm lists', async () => {
  const { read, invalidate } = setup();
  await read();
  invalidate();
  assert.deepEqual(await read(), ['read 2']);
});

test('only successful writes rotate mutationVersion, warm lists and in-flight GETs', async () => {
  const { client, read, load, replies, requests } = setup();
  const departments = () => load('departments', scope);
  await departments();
  replies.push(Response.json({ message: 'denied' }, { status: 403 }));
  await assert.rejects(client.api.post('/employees', {}), /denied/);
  assert.equal(client.getMutationVersion(), 0);
  assert.deepEqual(await departments(), ['read 1']);

  const pending = Promise.withResolvers();
  replies.push(pending.promise);
  const old = Promise.all([read(), read()]);
  assert.equal(requests.length, 3, 'same-generation GETs share one request');
  await client.api.post('/employees', {});
  assert.equal(client.getMutationVersion(), 1);
  const current = read();
  assert.equal(requests.length, 5);
  assert.deepEqual(await current, ['read 5']);
  pending.resolve(rows('old'));
  await old;
  assert.deepEqual(await read(), ['read 5']);
  assert.deepEqual(await departments(), ['read 6']);
});
