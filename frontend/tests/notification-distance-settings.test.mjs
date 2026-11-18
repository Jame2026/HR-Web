import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/features/system-admin-audit/settings/autoCheckoutDistances.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const helpers = {};
new Function('exports', code)(helpers);
const { emptyAlertDistances, readAlertDistances, serializeAlertDistances, effectiveAlertDistances, validateAlertDistances } = helpers;

test('saved pairs round-trip and empty values reset the override', () => {
  assert.deepEqual(readAlertDistances('{"first_m":50,"second_m":80}'), { first: '50', second: '80' });
  assert.equal(serializeAlertDistances({ first: '25', second: '75' }), '{"first_m":25,"second_m":75}');
  assert.equal(serializeAlertDistances(emptyAlertDistances()), null);
  assert.deepEqual(readAlertDistances(null), emptyAlertDistances());
  assert.throws(() => readAlertDistances('{"first_m":"50","second_m":80}'));
});
test('invalid, incomplete and out-of-radius pairs cannot be saved', () => {
  for (const value of [{ first: '', second: '80' }, { first: '50', second: '' }, { first: '0', second: '80' },
    { first: '90', second: '80' }, { first: '50', second: '50' }, { first: 'NaN', second: '80' }]) {
    assert.ok(validateAlertDistances(value));
    assert.throws(() => serializeAlertDistances(value));
  }
  assert.ok(validateAlertDistances({ first: '50', second: '100' }, 100));
  assert.equal(validateAlertDistances({ first: '50', second: '80' }, 100), null);
});
test('defaults use each office radius and explicit branch values beat company defaults', () => {
  assert.deepEqual(effectiveAlertDistances(emptyAlertDistances(), emptyAlertDistances(), 200), { first: '100', second: '160' });
  assert.deepEqual(effectiveAlertDistances(emptyAlertDistances(), { first: '30', second: '60' }, 200), { first: '30', second: '60' });
  assert.deepEqual(effectiveAlertDistances({ first: '20', second: '40' }, { first: '30', second: '60' }, 100), { first: '20', second: '40' });
});
test('smaller sites validate inherited values against their own radius', () => {
  const inherited = effectiveAlertDistances({ first: '25', second: '75' }, emptyAlertDistances(), 50);
  assert.ok(validateAlertDistances(effectiveAlertDistances(emptyAlertDistances(), inherited, 50), 50));
  assert.equal(validateAlertDistances(effectiveAlertDistances({ first: '20', second: '40' }, inherited, 50), 50), null);
});
