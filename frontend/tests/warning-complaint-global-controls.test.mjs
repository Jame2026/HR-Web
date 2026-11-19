import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [warningHeader, warningFilters, warningDate, warningPage, complaintHeader, complaintFilters, complaintDate] = await Promise.all([
  read('../src/features/employees-hr/warnings/components/DisciplinaryHeader.tsx'),
  read('../src/features/employees-hr/warnings/components/WarningFilterBar.tsx'),
  read('../src/features/employees-hr/warnings/components/DisciplinaryDateFilter.tsx'),
  read('../src/features/employees-hr/warnings/page.tsx'),
  read('../src/features/employees-hr/complaints/components/ComplaintHeader.tsx'),
  read('../src/features/employees-hr/complaints/components/ComplaintFilterBar.tsx'),
  read('../src/features/employees-hr/complaints/components/ComplaintDateFilter.tsx'),
]);

test('Warning uses direct create and a separate permission-gated settings menu', () => {
  assert.match(warningHeader, /<Button type="button" onClick=\{onOpenCreateModal\}>/);
  assert.match(warningHeader, /<AppIcon className="ri-add-line size-4" \/>/);
  assert.doesNotMatch(warningHeader, /size="lg"/);
  assert.match(warningHeader, /onClick=\{onOpenCreateModal\}/);
  assert.match(warningHeader, /aria-label=\{\$ui\("More Warning actions"\)\}/);
  assert.match(warningHeader, /<Link to="\/warnings\/settings">/);
  assert.doesNotMatch(warningHeader, /Create New Employee Warning|showDropdown/);
  assert.match(warningPage, /useWarningPermission\(\)/);
  assert.equal((warningPage.match(/canManageSettings=\{canManageWarningSettings\}/g) || []).length, 2);
});

test('Complaint uses a direct primary create action without an empty dropdown', () => {
  assert.match(complaintHeader, /<Button type="button" onClick=\{onNew\}>/);
  assert.match(complaintHeader, /<AppIcon className="ri-add-line size-4" \/>/);
  assert.doesNotMatch(complaintHeader, /size="lg"/);
  assert.match(complaintHeader, /<Button[\s\S]*onClick=\{onNew\}/);
  assert.match(complaintHeader, /\{canManage && \(/);
  assert.doesNotMatch(complaintHeader, /DropdownMenu|showDropdown|Create New Complaint/);
});

test('Warning and Complaint use the shared global filter toolbar and selects', () => {
  for (const source of [warningFilters, complaintFilters]) {
    assert.match(source, /<FilterToolbar/);
    assert.match(source, /className=\{filterSelectClassName\}/);
    assert.match(source, /Clear Filters/);
  }
  assert.doesNotMatch(warningFilters, /disciplinary\/settings|Warning Settings/);
  assert.doesNotMatch(complaintFilters, /Filter Settings/);
});

test('Complaint export panel opens without fade or scale', () => {
  const classes = complaintFilters.match(/id="complaint-export-menu" className="([^"]+)"/)?.[1];
  assert.ok(classes, 'export panel remains linked to its trigger');
  assert.match(classes, /\babsolute\b/);
  assert.doesNotMatch(classes, /\b(?:animate-in|fade-in|zoom-in|scale-|duration-100)/);
});

test('Warning and Complaint date and export triggers use shared buttons', () => {
  for (const source of [warningDate, complaintDate]) {
    assert.match(source, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
    assert.match(source, /variant=\{isActive \? "default" : "outline"\}/);
    assert.match(source, /size="sm"/);
    assert.doesNotMatch(source, /rounded-full/);
  }
  const trigger = (complaintFilters.match(/<Button\b[\s\S]*?<\/Button>/g) || [])
    .find(button => button.includes('aria-expanded={showExport}'));
  assert.ok(trigger, 'export trigger exposes showExport');
  assert.match(trigger, /variant="outline"/);
  assert.match(trigger, /aria-haspopup="menu"/);
  assert.match(trigger, /aria-controls="complaint-export-menu"/);
  assert.match(trigger, /onClick=\{\(\) => setShowExport\(\(open\) => !open\)\}/);
});
