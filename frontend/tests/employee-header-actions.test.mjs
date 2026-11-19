import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/features/employees-hr/employees/components/EmployeesHeader.tsx', import.meta.url), 'utf8');
const buttonSource = await readFile(new URL('../src/shared/components/ui/button.tsx', import.meta.url), 'utf8');

test('employee header menu contains only the settings action', () => {
  assert.doesNotMatch(source, /employees\.recruit/);
  assert.doesNotMatch(source, /employees\.changeStatus/);
  assert.match(source, /employees\.settings/);
});

test('employee settings uses a routed link instead of dropdown selection navigation', () => {
  assert.match(source, /<DropdownMenuItem asChild><Link to="\/employees\/settings">/);
  assert.doesNotMatch(source, /onSelect=/);
});

test('shared buttons keep a visible flush focus ring without an offset halo', () => {
  assert.match(buttonSource, /focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0/);
  assert.doesNotMatch(buttonSource, /focus-visible:ring-offset-2/);
});
