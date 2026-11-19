import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [modal, index] = await Promise.all([
  read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx'),
  read('../src/index.css'),
]);

test('Change Status uses the primary Poppins display font', () => {
  assert.match(modal, /change-status-form[\s\S]*font-display/);
});

test('Change Status control sizing is promoted to the global form baseline', () => {
  assert.doesNotMatch(index, /@import "\.\/styles\/change-status-form\.css"/);
  assert.match(index, /input:where\(:not\(/);
  assert.match(index, /button:where\(\[aria-haspopup="listbox"\]\)/);
  assert.match(index, /font-size: 0\.875rem/);
  assert.match(index, /min-height: 36px/);
  assert.match(index, /border-radius: 6px/);
  assert.match(index, /padding-left: 14px/);
  assert.match(index, /@media \(pointer: coarse\)/);
  assert.match(index, /textarea \{[\s\S]*?min-height: 5rem/);
  assert.match(index, /\[data-ui="rate-item-table"\] td/);
  assert.match(index, /h3:where\(\.uppercase\)/);
});

test('Global form baseline stays overridable by field utilities', () => {
  assert.doesNotMatch(index, /\.change-status-form :is\(/);
  assert.match(index, /select:not\(\[class\*="h-"\]\):not\(\[class\*="py-"\]\)/);
});
