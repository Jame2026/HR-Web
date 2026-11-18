import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [header, filters] = await Promise.all([
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitHeader.tsx'),
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitFilterBar.tsx'),
]);

test('Exit primary button directly opens create instead of a combined dropdown', () => {
  assert.match(header, /<Button[\s\S]*size="lg"[\s\S]*onClick=\{onRecord\}/);
  assert.match(header, /\{\$ui\("Exits"\)\}/);
  assert.doesNotMatch(header, /Create New Exit|showDropdown/);
});

test('Exit has a separate permission-gated three-dot settings menu', () => {
  assert.match(header, /canManageSettings = false/);
  assert.match(header, /\{canManageSettings && \(/);
  assert.match(header, /<DropdownMenuTrigger asChild>/);
  assert.match(header, /aria-label=\{\$ui\("More Exit actions"\)\}/);
  assert.match(header, /ri-more-line/);
  assert.match(header, /<DropdownMenuItem asChild>[\s\S]*<Link to="\/exit\/settings"/);
});

test('Exit filters and export use the shared global styles', () => {
  assert.match(filters, /<FilterToolbar/);
  assert.match(filters, /filterSelectClassName/);
  assert.equal((filters.match(/className=\{filterSelectClassName\}/g) || []).length, 2);
  assert.match(filters, /variant=\{showExport \? "secondary" : "outline"\}/);
  assert.match(filters, /aria-haspopup="menu"/);
  assert.match(filters, /aria-expanded=\{showExport\}/);
});
