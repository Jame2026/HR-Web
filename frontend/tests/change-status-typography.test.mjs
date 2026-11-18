import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [modal, styles, index] = await Promise.all([
  read('../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx'),
  read('../src/styles/change-status-form.css'),
  read('../src/index.css'),
]);

test('Change Status uses the primary Poppins display font', () => {
  assert.match(modal, /change-status-form[\s\S]*font-display/);
  assert.match(index, /@import "\.\/styles\/change-status-form\.css"/);
});

test('Change Status enlarges native and searchable controls without global leakage', () => {
  assert.match(styles, /\.change-status-form :is\(/);
  assert.match(styles, /font-size: 1\.125rem/);
  assert.match(styles, /min-height: 2rem/);
  assert.match(styles, /button\[aria-haspopup="listbox"\]/);
  assert.match(styles, /\.change-status-form label \{/);
  assert.match(styles, /\.change-status-form h3\.uppercase \{/);
  assert.match(styles, /font-size: 1rem/);
  assert.match(styles, /font-size: 0\.875rem/);
  assert.match(styles, /@media \(pointer: coarse\)/);
  assert.match(styles, /min-height: 2\.75rem/);
  assert.match(styles, /\.change-status-form textarea/);
  assert.match(styles, /\.change-status-form \[data-ui="rate-item-table"\] td/);
  assert.doesNotMatch(styles, /^input|^select|^textarea/m);
});
