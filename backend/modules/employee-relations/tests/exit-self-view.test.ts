import assert from 'node:assert/strict';
import test from 'node:test';
import { hideExitMeta, withoutExitMeta } from '../policies/exit-self-view.js';

const meta = (remark: string) => `[EXIT_META:${JSON.stringify({ is_blacklisted: true, remark, severance_pay_info: { eligible: false } })}]`;

test('the hidden copy is removed and the reason is kept', () => {
  assert.equal(withoutExitMeta(`${meta('HR note')}Found a new job`), 'Found a new job');
  assert.equal(withoutExitMeta('Found a new job [team lead]'), 'Found a new job [team lead]');
});

test('brackets, quotes and braces in the HR remark do not leak', () => {
  for (const remark of ['a ] b', 'say "no" }] secret', 'x \\ " ]']) {
    assert.equal(withoutExitMeta(`${meta(remark)}Reason`), 'Reason');
  }
});

test('repeated or broken copies never show their contents', () => {
  assert.equal(withoutExitMeta(`${meta('one')}${meta('two')}Reason`), 'Reason');
  assert.equal(withoutExitMeta('[EXIT_META:{"remark":"secret"'), '');
});

test('an exit without a reason is left alone', () => {
  const exit = { reason_description: null };
  hideExitMeta(exit);
  assert.equal(exit.reason_description, null);
});
