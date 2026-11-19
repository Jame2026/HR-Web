import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [header, filters, table, tableRow] = await Promise.all([
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitHeader.tsx'),
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitFilterBar.tsx'),
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitTable.tsx'),
  read('../src/features/recruitment-onboarding/offboarding/exits/components/ExitTableRow.tsx'),
]);

test('Exit primary button matches the Add Employee button and directly opens create', () => {
  assert.match(header, /<Button type="button" onClick=\{onRecord\}>/);
  assert.match(header, /<AppIcon className="ri-add-line size-4" \/>/);
  assert.doesNotMatch(header, /size="lg"/);
  assert.doesNotMatch(header, /min-w-\[12\.5rem\]|text-sm font-semibold shadow-sm/);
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

test('Exit records match the Change Status table sizing', () => {
  assert.match(table, /min-w-\[2000px\] text-left text-sm border-collapse/);
  assert.match(table, /font-semibold whitespace-nowrap text-sm/);
  assert.match(table, /py-3\.5 px-4 min-w-\[120px\] select-none/);
  assert.match(tableRow, /text-sm text-foreground whitespace-nowrap/);
  assert.match(tableRow, /py-3\.5 px-4/);
  assert.match(tableRow, /w-8 h-8 rounded-full/);
  assert.match(tableRow, /text-xs font-medium px-2\.5 py-1/);
  assert.match(tableRow, /flex items-center gap-2 whitespace-nowrap/);
  assert.doesNotMatch(tableRow, /mt-1/);
});
