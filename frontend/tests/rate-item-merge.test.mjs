import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const path = new URL('../src/features/employees-hr/employees/settings/rateItemSettings.ts', import.meta.url);
const source = readFileSync(path, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exports = {};
new Function('exports', compiled)(exports);
const { mergeRateItemSettings } = exports;

const setting = (name, default_amount, display_order, status = 'active', remark = '') => ({
  id: `s-${name}`, name, default_amount, remark, status, display_order,
});

test('a renamed setup item does not appear twice for employees still storing the old name', () => {
  // Setup renamed "13th month salary" to "5th month salary"; older employee rows still carry the old name.
  const settings = [
    setting('Gasoline', 0, 1),
    setting('5th month salary', 0, 7, 'active', 'Offer on every anniversary.'),
    setting('Position', 0, 9),
  ];
  const saved = [
    { name: 'Gasoline', amount: 60, remark: '' },
    { name: '13th month salary', amount: 1, remark: 'Offer to specific employees.' },
    { name: 'Position', amount: 20, remark: '' },
  ];

  const merged = mergeRateItemSettings(settings, saved);

  assert.deepEqual(merged.map((item) => item.name), ['Gasoline', '5th month salary', 'Position']);
  assert.equal(merged.filter((item) => /month salary/i.test(item.name)).length, 1);
  // Amounts still match by name for the items that did not change.
  assert.equal(merged[0].amount, 60);
  assert.equal(merged[2].amount, 20);
  // The renamed item falls back to its setup default rather than showing the stale row.
  assert.equal(merged[1].amount, 0);
  assert.equal(merged[1].remark, 'Offer on every anniversary.');
});

test('inactive setup items are hidden and setup order wins', () => {
  const settings = [
    setting('B', 5, 20),
    setting('A', 1, 10),
    setting('Retired', 9, 5, 'inactive'),
  ];
  assert.deepEqual(mergeRateItemSettings(settings, []).map((item) => item.name), ['A', 'B']);
});

test('saved values override setup defaults, and an empty setup list renders nothing', () => {
  const settings = [setting('Gasoline', 0, 1, 'active', 'Default remark')];
  const saved = [{ name: '  gasoline ', amount: 60, remark: 'Custom' }];
  const merged = mergeRateItemSettings(settings, saved);
  assert.deepEqual(merged, [{ name: 'Gasoline', amount: 60, remark: 'Custom' }]);
  assert.deepEqual(mergeRateItemSettings([], saved), []);
});
