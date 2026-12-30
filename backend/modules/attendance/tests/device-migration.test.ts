import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { decryptPayload, encryptPayload, templateKey } from '../integrations/biometric/migration-crypto.js';
import {
  parseCommandResults, parseOperlogUpload, renderMigrationCommand, updateUserInfoCommand,
} from '../integrations/biometric/migration-protocol.js';
import { itemTransition, runStatusFromItems, runTransition } from '../integrations/biometric/migration-state.js';

const template = randomBytes(60).toString('base64');
const user = { pin: '12', name: 'Sok Dara', privilege: 0, password: '', card: '' };

test('uploaded user and fingerprint lines render back as target commands', () => {
  const body = `OPLOG 0\nUSER PIN=12\tName=Sok Dara\tPri=0\tPasswd=\tCard=\tGrp=1\nFP PIN=12\tFID=1\tSize=${template.length}\tValid=1\tTMP=${template}\n`;
  const { users, templates, rejected } = parseOperlogUpload(body);
  assert.deepEqual(rejected, []);
  const payload = { user: users[0]!, templates };
  assert.match(renderMigrationCommand('update_user', '12', null, payload), /^DATA UPDATE USERINFO PIN=12\t/);
  assert.ok(renderMigrationCommand('update_fp', '12', 1, payload).endsWith(`TMP=${template}`));
  assert.throws(() => renderMigrationCommand('update_fp', '12', 2, payload), RangeError);
});

test('values that could add fields or commands are refused', () => {
  for (const name of ['a\tPri=14', 'a\nDATA DELETE USERINFO PIN=1', 'a\rb']) {
    assert.throws(() => updateUserInfoCommand({ ...user, name }), RangeError);
  }
  const bad = parseOperlogUpload('FP PIN=12\tFID=99\tSize=4\tValid=1\tTMP=AAAA');
  assert.equal(bad.templates.length, 0);
  assert.equal(bad.rejected.length, 1);
});

test('command results keep the sign of the return code', () => {
  assert.deepEqual(parseCommandResults('ID=5&Return=0&CMD=DATA\nID=6&Return=-3'), [
    { id: 5n, returnCode: 0 }, { id: 6n, returnCode: -3 },
  ]);
});

test('payloads are encrypted, bound to their item, and need a key', () => {
  delete process.env.DEVICE_TEMPLATE_KEY;
  assert.throws(() => templateKey(), /not set/);
  process.env.DEVICE_TEMPLATE_KEY = randomBytes(32).toString('base64');
  const sealed = encryptPayload(template, 'item-1');
  assert.ok(!sealed.includes(template));
  assert.equal(decryptPayload(sealed, 'item-1'), template);
  assert.throws(() => decryptPayload(sealed, 'item-2'));
});

test('every final state purges the payload, and mixed results are partial', () => {
  for (const to of ['partial', 'failed', 'cancelled', 'expired'] as const) {
    assert.equal(itemTransition('collecting', to).payload, null);
  }
  assert.equal(itemTransition('sending', 'completed').payload, null);
  assert.equal(runStatusFromItems(['completed', 'failed']), 'partial');
  assert.ok(runTransition('collecting', 'partial').completed_at);
  assert.throws(() => runTransition('completed', 'sending'));
});
