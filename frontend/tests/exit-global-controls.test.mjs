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
  assert.match(filters, /import \{[^}]*DropdownMenu[^}]*\} from "@\/shared\/components\/ui\/dropdown-menu"/);
  const trigger = filters.match(/<DropdownMenuTrigger asChild>\s*<Button\b[\s\S]*?<\/Button>/)?.[0];
  assert.ok(trigger, 'export trigger is wrapped by DropdownMenuTrigger');
  assert.match(trigger, /variant="outline"/);
  assert.match(trigger, /aria-haspopup="menu"/);
  assert.match(trigger, /group-data-\[state=open\]:rotate-180/);
  assert.match(filters, /<DropdownMenuContent align="end" sideOffset=\{8\}/);
  assert.doesNotMatch(filters, /aria-expanded=\{showExport\}|aria-controls="exit-export-menu"|setShowExport|exportRef/);
});

test('Exit export panel uses the shared dropdown without fade or scale', () => {
  const classes = filters.match(/<DropdownMenuContent\b[^>]*className="([^"]+)"/)?.[1];
  assert.ok(classes, 'export panel remains styled');
  assert.doesNotMatch(classes, /\b(?:animate-in|fade-in|zoom-in|scale-|duration-100)/);
  assert.doesNotMatch(filters, /document\.addEventListener/);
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
