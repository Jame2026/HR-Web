import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/features/employees-hr/employees/components/EmployeesHeader.tsx', import.meta.url), 'utf8');
const buttonSource = await readFile(new URL('../src/shared/components/ui/button.tsx', import.meta.url), 'utf8');
const dropdownSource = await readFile(new URL('../src/shared/components/ui/dropdown-menu.tsx', import.meta.url), 'utf8');
const pageSource = await readFile(new URL('../src/features/employees-hr/employees/page.tsx', import.meta.url), 'utf8');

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

test('shared dropdown content opts out of popover scaling that causes visual jumps', () => {
  assert.match(dropdownSource, /data-motion="none"/);
  assert.doesNotMatch(dropdownSource, /data-motion="popover"/);
});

test('employee directory omits the matching-employees count without changing filtering', () => {
  assert.doesNotMatch(pageSource, /employees\.results/);
  assert.match(pageSource, /employees=\{emp\.filtered\}/);
});

test('employee header omits the descriptive subtitle but retains title and actions', () => {
  assert.doesNotMatch(source, /employees\.subtitle/);
  assert.match(source, /employees\.title/);
  assert.match(source, /employees\.add/);
});
