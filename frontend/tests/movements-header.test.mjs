import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/features/employees-hr/status-changes/components/MovementsHeader.tsx', import.meta.url), 'utf8');

test('Change Status is rendered as a large primary header action', () => {
  assert.match(source, /<Button[\s\S]*size="lg"[\s\S]*min-w-\[12\.5rem\][^\n]*text-sm font-semibold/);
  assert.match(source, /ri-arrow-down-s-line text-sm/);
  assert.match(source, /\{\$ui\("Change Status"\)\}/);
  assert.doesNotMatch(source, /\{\$ui\("Change Statuses"\)\}/);
});

test('the dropdown follows the enlarged button height', () => {
  assert.match(source, /absolute right-0 top-full mt-2/);
  assert.doesNotMatch(source, /absolute right-0 top-8/);
});

test('Change Status title is styled bold like the employee page title', () => {
  assert.match(source, /<h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">/);
  assert.doesNotMatch(source, /<h1[^>]*font-normal/);
});
