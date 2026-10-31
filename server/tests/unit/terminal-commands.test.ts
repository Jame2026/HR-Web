import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEVICE_USER_ID_PATTERN, deleteUserCommand, deviceName, devicePin, deviceUserId, enrollFingerprintCommand, nextPins, userInfoCommand,
} from '../../services/terminal-commands.js';

test('PINs must be 1-14 digits and lose leading zeros', () => {
  assert.equal(devicePin('007'), '7');
  assert.equal(devicePin(' 42 '), '42');
  for (const bad of ['', null, 'KPT 7', '1;2', '1\r\nCLEAR DATA', '123456789012345']) assert.equal(devicePin(bad as string), null, String(bad));
});

test('names cannot break out of the command', () => {
  assert.equal(deviceName('Sok\tDara\r\nCLEAR ALL', '7'), 'Sok Dara CLEAR ALL');
  assert.equal(deviceName('a&b=c', '7'), 'a b c');
  assert.equal(deviceName('   ', '7'), 'User 7');
  assert.equal(deviceName('x'.repeat(40), '7').length, 24);
  const cmd = userInfoCommand('7', 'Sok\nDara');
  assert.equal(cmd, 'DATA UPDATE USERINFO PIN=7\tName=Sok Dara\tPri=0\tPasswd=\tCard=\tGrp=1');
  assert.ok(!/[\r\n]/.test(cmd));
});

test('delete and enroll commands', () => {
  assert.equal(deleteUserCommand('7'), 'DATA DELETE USERINFO PIN=7');
  assert.equal(enrollFingerprintCommand('7', 6), 'ENROLL_FP PIN=7&FID=6&RETRY=3');
  assert.throws(() => enrollFingerprintCommand('7', 10));
  assert.throws(() => enrollFingerprintCommand('7', 1.5));
});

test('KampongThom MB460 uses its own user IDs', () => {
  assert.equal(deviceUserId('TTQ5255000213', { first_name: 'Kan', last_name: 'Mab', biometric_user_id: '099' }), '2');
  assert.equal(deviceUserId('TTQ5255000213', { first_name: 'Mab', last_name: 'Kan' }), '2');
  assert.equal(deviceUserId('OTHER', { first_name: 'Kan', last_name: 'Mab', biometric_user_id: '099' }), '099');
  assert.equal(deviceUserId('OTHER', { first_name: 'X' }), null);
});

test('next PINs continue after the highest one', () => {
  assert.deepEqual(nextPins(['001', '12', null, 'abc'], 2), ['013', '014']);
  assert.deepEqual(nextPins(['999'], 1), ['1000']);
});

test('stored device user IDs allow the formats the punch matcher understands', () => {
  for (const ok of ['7', '007', 'KPT 7', 'A-12']) assert.ok(DEVICE_USER_ID_PATTERN.test(ok), ok);
  for (const bad of ['', ' 7', '7\t1', '1\n2', 'x'.repeat(21)]) assert.ok(!DEVICE_USER_ID_PATTERN.test(bad), bad);
});
