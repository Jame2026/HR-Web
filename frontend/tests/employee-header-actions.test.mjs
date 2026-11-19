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

test('shared outline buttons keep the same surface while their menu is open', () => {
  const outline = buttonSource.match(/outline:\s*"([^"]+)"/)?.[1];
  assert.ok(outline, 'shared outline variant exists');
  const classes = outline.split(/\s+/);
  for (const token of [
    'border', 'border-input', 'bg-card', 'hover:bg-accent', 'hover:text-accent-foreground',
    // An open trigger must look exactly like a closed one: same surface, no hover tint.
    'aria-expanded:bg-card', 'aria-expanded:text-foreground', 'aria-expanded:hover:bg-card',
  ]) assert.ok(classes.includes(token), `outline retains ${token}`);
  // Open-state styling is limited to the committed aria-expanded tokens; no others are required.
  assert.deepEqual(
    [...new Set(classes.filter((token) => token.startsWith('aria-expanded:')))].sort(),
    ['aria-expanded:bg-card', 'aria-expanded:hover:bg-card', 'aria-expanded:text-foreground'],
  );
  assert.doesNotMatch(outline, /aria-expanded:(?:hover:)?bg-(?:secondary|accent|muted)/);
  assert.doesNotMatch(outline, /\b(?:border-(?:0|2|4|8)|ring-0|outline-none)\b/);
  assert.match(buttonSource, /transition-\[background-color,color,box-shadow\]/);
});

test('shared dropdown content opts out of entrance and exit motion that causes visual jumps', () => {
  assert.match(dropdownSource, /data-motion="none"/);
  assert.doesNotMatch(dropdownSource, /data-motion="popover"/);
  assert.doesNotMatch(dropdownSource, /\b(?:animate-(?:in|out)|fade-(?:in|out)|zoom-(?:in|out))/);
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
