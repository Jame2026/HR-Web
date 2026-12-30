// No database and no terminal: see device-migration-fake.ts and device-migration-terminals.ts.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ConflictError, ForbiddenError } from '../../../utils/http-error.js';
import {
  PASSWORD, actor, elsewhere, employee, hr, lifecycle, otherHr, rows, runSource, runTarget, service, setup, start,
  tables, template,
} from './device-migration-terminals.js';

const run = () => rows('device_migration_runs')[0];
const items = () => rows('device_migration_items');
const commands = () => rows('biometric_device_commands');
const links = () => rows('device_employees').map(({ device_id, employee_id, pin, state }) => ({ device_id, employee_id, pin, state }));
const assertPurged = () => assert.ok(items().length && items().every((item) => item.payload === null), 'payloads are purged');
const unanswered = () => commands().filter((row) => ['pending', 'sent'].includes(row.status));

function assertNoSecrets(value: unknown) {
  const text = JSON.stringify(value, (_key, entry) => (typeof entry === 'bigint' ? String(entry) : entry));
  assert.doesNotMatch(text, /"payload"|TMP=|Passwd/);
  for (const secret of [PASSWORD, template('7', 0), template('7', 1), ...items().flatMap((item) => item.payload ?? [])]) {
    assert.ok(!text.includes(secret), 'a secret leaked');
  }
}

test('a normal copy completes and links the employee to the target', async () => {
  setup(employee('ann', '007'));
  assert.equal((await start()).employees, 1);
  await runSource();
  assert.equal(items()[0].status, 'sending');
  assert.match(items()[0].payload, /^v1\./);
  assert.ok(!items()[0].payload.includes(template('7', 0)), 'stored encrypted');
  const target = await runTarget();
  assert.deepEqual([...target.users], ['7']);
  assert.deepEqual([...target.fingers], [['7:0', template('7', 0)], ['7:1', template('7', 1)]]);
  assert.equal(items()[0].status, 'completed');
  assert.equal(run().status, 'completed');
  assert.ok(run().completed_at);
  assert.deepEqual(links(), [{ device_id: 'target', employee_id: 'ann', pin: '7', state: 'added' }]);
  assertPurged();
  assert.equal(rows('audit_logs').filter((log) => log.description.startsWith('Device migration completed')).length, 1);
});

/** Starts and finishes a copy in which only 'ok' (PIN 8) may be moved. */
async function onlyPin8Moves() {
  const result = await start();
  assert.deepEqual([result.employees, result.unmatched], [1, 1]);
  assert.deepEqual(items().map((item) => item.employee_id), ['ok']);
  await runSource();
  assert.deepEqual([...(await runTarget()).users], ['8']);
  assert.deepEqual(links().filter((link) => link.state === 'added' && link.pin === '8').length, 1);
}

test('two employees sharing a PIN are both skipped', async () => {
  setup(employee('ann', '7'), employee('bob', '007'), employee('ok', '8'));
  await onlyPin8Moves();
});

const holders = {
  resigned: { status: 'resigned' },
  deleted: { deleted_at: new Date() },
  'other-BU': { branch_id: 'bu2' },
};
for (const [kind, extra] of Object.entries(holders)) {
  test(`a ${kind} holder of a PIN means nobody gets that template`, async () => {
    // Once away from the source, once on it.
    for (const where of [elsewhere, {}]) {
      setup(employee('ann', '7'), employee('old', '07', { ...extra, ...where }), employee('ok', '8'));
      await onlyPin8Moves();
    }
    setup(employee('old', '7', extra), employee('ok', '8'));
    await onlyPin8Moves();
  });
}

test('a PIN held by someone else on the target is skipped', async () => {
  const onTarget = (state: string) => ({ id: 'link', device_id: 'target', employee_id: 'zed', pin: '007', state });
  setup(employee('ann', '7'), employee('ok', '8'), employee('zed', null, elsewhere));
  rows('device_employees').push(onTarget('added'));
  await onlyPin8Moves();
  setup(employee('ann', '7'), employee('zed', null, elsewhere));
  rows('device_employees').push(onTarget('removed'));
  assert.equal((await start()).employees, 1, 'a removed link holds nothing');
});

test('an employee linked on the target under another PIN is skipped', async () => {
  const annOn = (device_id: string, pin: string) => ({ id: device_id, device_id, employee_id: 'ann', pin, state: 'added' });
  setup(employee('ann', null), employee('ok', '8'));
  rows('device_employees').push(annOn('source', '5'), annOn('target', '7'));
  await onlyPin8Moves();
  assert.deepEqual(
    links().filter((link) => link.device_id === 'target' && link.employee_id === 'ann'),
    [{ device_id: 'target', employee_id: 'ann', pin: '7', state: 'added' }],
  );
});

test('a refused fingerprint gives partial; a refused user gives failed', async () => {
  setup(employee('ann', '7'));
  await start();
  await runSource();
  await runTarget({ refuseFinger: 1 });
  assert.deepEqual([items()[0].status, run().status], ['partial', 'partial']);
  assert.match(items()[0].error, /refused a fingerprint/);
  assert.equal(links()[0].state, 'added');
  assertPurged();

  setup(employee('ann', '7'));
  await start();
  await runSource();
  await runTarget({ refuseUser: true });
  assert.deepEqual([items()[0].status, run().status], ['failed', 'failed']);
  assert.deepEqual(links(), []);
  assert.equal(unanswered().length, 0);
  assertPurged();
});

test('a cancelled, never sent update command does not count as completed', async () => {
  for (const [step, status] of [['update_fp', 'partial'], ['update_user', 'failed']]) {
    setup(employee('ann', '7'));
    await start();
    await runSource();
    commands().find((row) => row.migration_step === step)!.status = 'cancelled';
    await runTarget();
    assert.deepEqual([items()[0].status, run().status], [status, status], step);
    assertPurged();
  }
});

test('cancel purges payloads and stops delivery and uploads', async () => {
  setup(employee('ann', '7'));
  const { id } = await start();
  await runSource();
  assert.ok(items()[0].payload);
  const queued = { ...unanswered()[0] };
  const result = await service.cancel(id, hr, actor);
  assert.equal(result.status, 'cancelled');
  assertNoSecrets(result);
  assertPurged();
  assert.equal(unanswered().length, 0);
  assert.equal(await lifecycle.render(queued as never), null);
  assert.equal(await lifecycle.ack(queued.id, 0), false);
  assert.equal((await lifecycle.upload('SRC', 'USER PIN=7\tName=Late')).updated, 0);
  assertPurged();
  await assert.rejects(service.cancel(id, hr, actor), ConflictError);
});

test('a run is expired after 24 hours and its payloads purged', async () => {
  for (const trigger of [() => service.list(hr), () => lifecycle.expireMigrations()]) {
    setup(employee('ann', '7'));
    await start();
    await runSource();
    const lifetime = run().expires_at.getTime() - Date.now();
    assert.ok(lifetime > 23.9 * 3600_000 && lifetime <= 24 * 3600_000);
    await trigger();
    assert.equal(run().status, 'sending', 'not expired early');
    const queued = { ...unanswered()[0] };
    run().expires_at = new Date(Date.now() - 1);
    assert.equal(await lifecycle.render(queued as never), null, 'nothing is sent once due');
    await trigger();
    assert.deepEqual([run().status, items()[0].status], ['expired', 'expired']);
    assertPurged();
    assert.equal(unanswered().length, 0);
  }
});

test('a user of another branch is denied', async () => {
  setup(employee('ann', '7'));
  await assert.rejects(service.start('source', 'target', otherHr, actor), ForbiddenError);
  assert.equal(rows('device_migration_runs').length, 0);
  const { id } = await start();
  await assert.rejects(service.get(id, otherHr), ForbiddenError);
  await assert.rejects(service.cancel(id, otherHr, actor), ForbiddenError);
  assert.equal(run().status, 'collecting');
  assert.deepEqual(await service.list(otherHr), []);
  assert.equal((await service.list(hr)).length, 1);
  // Either terminal outside the branch is enough.
  for (const device of rows('biometric_devices')) {
    device.branch_id = 'bu2';
    await assert.rejects(service.get(id, hr), ForbiddenError);
    assert.deepEqual(await service.list(hr), []);
    device.branch_id = 'bu1';
  }
});

test('no API result or audit entry contains payload or template text', async () => {
  setup(employee('ann', '7'));
  const started = await start();
  const bad = await lifecycle.upload('SRC', `FP PIN=7\tFID=0\tSize=1\tValid=1\tTMP=${template('7', 0)}`);
  assert.equal(bad.rejected.length, 1);
  assertNoSecrets([started, bad]);
  await runSource();
  assert.ok(items()[0].payload, 'checked while a payload is held');
  assertNoSecrets([await service.get(started.id, hr), await service.list(hr)]);
  await runTarget();
  assertNoSecrets([await service.get(started.id, hr), await service.list(hr), tables.audit_logs]);
});

test('a repeated or early answer does not fail an item that is still being sent', async () => {
  const seen: Record<string, string> = {};
  for (const step of ['query_fp', 'update_fp']) {
    setup(employee('ann', '7'));
    await start();
    await runSource();
    // query_fp: the source posts its answer again. update_fp: the target answers a finger before the user.
    await lifecycle.ack(commands().find((row) => row.migration_step === step)!.id, 0);
    seen[step] = items()[0].status;
  }
  assert.deepEqual(seen, { query_fp: 'sending', update_fp: 'sending' });
});

test('a user the target accepted stays linked when the run is then cancelled', async () => {
  setup(employee('ann', '7'));
  const started = await start();
  await runSource();
  await lifecycle.ack(commands().find((row) => row.migration_step === 'update_user')!.id, 0);
  await service.cancel(started.id, hr, { email: 'hr@example.test', role: 'HR' });
  assert.ok(tables.device_employees.some((row) => row.employee_id === 'ann' && row.state === 'added' && row.device_id !== 'source'));
});
