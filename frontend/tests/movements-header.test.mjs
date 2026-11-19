import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/features/employees-hr/status-changes/components/MovementsHeader.tsx', import.meta.url), 'utf8');

test('Change Status primary action matches the Add Employee button and directly opens create', () => {
  assert.match(source, /<Button type="button" onClick=\{onOpenRecordModal\}>/);
  assert.match(source, /<AppIcon className="ri-add-line size-4" \/>/);
  assert.doesNotMatch(source, /size="lg"/);
  assert.doesNotMatch(source, /min-w-\[12\.5rem\]|text-sm font-semibold shadow-sm/);
  assert.match(source, /\{\$ui\("Change Status"\)\}/);
  assert.doesNotMatch(source, /\{\$ui\("Change Statuses"\)\}/);
  assert.doesNotMatch(source, /Create New Change Status|showDropdown/);
});

test('a separate three-dot menu contains only the routed settings action', () => {
  assert.match(source, /<DropdownMenuTrigger asChild>/);
  assert.match(source, /aria-label=\{\$ui\("More Change Status actions"\)\}/);
  assert.match(source, /ri-more-line/);
  assert.match(source, /<DropdownMenuItem asChild>[\s\S]*<Link to="\/change-statuses\/settings"/);
  assert.doesNotMatch(source, /role="menu"/);
});

test('Change Status title is styled bold like the employee page title', () => {
  assert.match(source, /<h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">/);
  assert.doesNotMatch(source, /<h1[^>]*font-normal/);
});
