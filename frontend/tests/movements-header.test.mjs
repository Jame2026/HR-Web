import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/features/employees-hr/status-changes/components/MovementsHeader.tsx', import.meta.url), 'utf8');

test('Change Statuses is rendered as a large primary header action', () => {
  assert.match(source, /<Button[\s\S]*size="lg"[\s\S]*min-w-\[12\.5rem\][^\n]*text-sm font-semibold/);
  assert.match(source, /ri-arrow-down-s-line text-sm/);
});

test('the dropdown follows the enlarged button height', () => {
  assert.match(source, /absolute right-0 top-full mt-2/);
  assert.doesNotMatch(source, /absolute right-0 top-8/);
});
