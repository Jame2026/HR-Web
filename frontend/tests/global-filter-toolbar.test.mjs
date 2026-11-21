import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const outlineTrigger = (source, state) => {
  const triggers = (source.match(/<Button\b[\s\S]*?<\/Button>/g) || [])
    .filter(button => button.includes(`aria-expanded={${state}}`));
  assert.equal(triggers.length, 1, `one trigger bound to ${state}`);
  assert.match(triggers[0], /variant=["']outline["']/);
  assert.match(triggers[0], /size="sm"/);
  return triggers[0];
};
const dropdownTrigger = source => {
  const trigger = source.match(/<DropdownMenuTrigger asChild>\s*<Button\b[\s\S]*?<\/Button>/)?.[0];
  assert.ok(trigger, 'DropdownMenuTrigger asChild wraps the shared Button');
  assert.match(trigger, /variant=["']outline["']/);
  assert.match(trigger, /size="sm"/);
  return trigger;
};
const [toolbar, employeeFilters, movementFilters, employeeExport, movementExport, movementDate] = await Promise.all([
  read('../src/shared/components/ui/filter-toolbar.tsx'),
  read('../src/features/employees-hr/employees/components/EmployeesFilterBar.tsx'),
  read('../src/features/employees-hr/status-changes/components/MovementsFilterBar.tsx'),
  read('../src/features/employees-hr/employees/components/EmployeesExportMenu.tsx'),
  read('../src/features/employees-hr/status-changes/components/MovementsExportMenu.tsx'),
  read('../src/features/employees-hr/status-changes/components/filters/MovementsDateRangeFilter.tsx'),
]);

test('employee and change-status pages use the shared global filter layout', () => {
  assert.match(employeeFilters, /<FilterToolbar/);
  assert.match(movementFilters, /<FilterToolbar/);
  assert.match(toolbar, /data-ui="filter-toolbar"/);
  assert.match(toolbar, /space-y-4 border-b border-border p-4 sm:p-5/);
  assert.match(toolbar, /lg:flex-row lg:items-center lg:justify-between/);
  assert.match(toolbar, /border-t border-border pt-4/);
});

test('change-status quick and advanced filters follow the employee structure', () => {
  assert.match(movementFilters, /quickFilters=\{<>[\s\S]*aria-label=\{\$ui\("Status"\)\}[\s\S]*Show Salary/);
  assert.match(movementFilters, /advancedOpen=\{showFilters\}/);
  assert.match(movementFilters, /advancedFilters=\{<>[\s\S]*EmployeesFilterDropdown[\s\S]*MovementsDateRangeFilter[\s\S]*EmployeesContractTypeFilter[\s\S]*EmployeesJobStatusFilter/);
  assert.match(movementFilters, /Clear Filters/);
});

test('employee and change-status selects use the same global focus and sizing style', () => {
  assert.match(toolbar, /export const filterSelectClassName = "h-9 max-w-full cursor-pointer rounded-md/);
  assert.match(toolbar, /focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0/);
  assert.match(employeeFilters, /className=\{filterSelectClassName\}/g);
  assert.match(movementFilters, /className=\{filterSelectClassName\}/);
});

test('employee and change-status export triggers use the shared global dropdown', () => {
  for (const source of [employeeExport, movementExport]) {
    assert.match(source, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
    assert.match(source, /import \{[^}]*DropdownMenu[^}]*\} from "@\/shared\/components\/ui\/dropdown-menu"/);
    const trigger = dropdownTrigger(source);
    assert.match(trigger, /aria-haspopup="menu"/);
    assert.match(trigger, /group/);
    assert.match(trigger, /group-data-\[state=open\]:rotate-180/);
    assert.match(source, /<DropdownMenuContent\b[^>]*align="end"/);
    assert.doesNotMatch(source, /setOpen|menuRef|document\.addEventListener/);
  }
  assert.match(dropdownTrigger(employeeExport), /disabled=\{disabled \|\| employees\.length === 0\}/);
  assert.match(dropdownTrigger(movementExport), /disabled=\{disabled\}/);
});

test('change-status import and export controls mirror the employee page UI', () => {
  const importButton = '<Button type="button" variant="outline" size="sm" onClick={onOpenImport}><AppIcon className="ri-upload-line size-4" />';
  assert.ok(employeeFilters.includes(importButton));
  assert.ok(movementFilters.includes(importButton));

  for (const source of [employeeExport, movementExport]) {
    assert.match(source, /border-t-transparent rounded-full animate-spin/);
    assert.match(source, /ri-download-line text-xs text-primary/);
    assert.match(source, /<DropdownMenuLabel/);
    assert.match(source, /Export As/);
    assert.match(source, /sideOffset=\{6\}/);
    assert.match(source, /w-48 rounded-md border-border bg-white/);
    assert.match(source, /Excel Spreadsheet/);
    assert.match(source, /<span className="text-\[10px\] text-muted-foreground">\.pdf<\/span>/);
    assert.match(source, /<span className="text-\[10px\] text-muted-foreground">\.xlsx<\/span>/);
  }
  assert.ok(movementExport.indexOf('handleExport("pdf")') < movementExport.indexOf('handleExport("xlsx")'));
  assert.doesNotMatch(movementExport, /Current table format|Print-ready document|ri-download-2-line/);
});

test('change-status import dialog uses the employee import shell and shared dropzone', async () => {
  const [dialog, preview, dropzone] = await Promise.all([
    read('../src/features/employees-hr/status-changes/components/ImportChangeStatusModal.tsx'),
    read('../src/features/employees-hr/status-changes/components/import/ImportChangeStatusPreview.tsx'),
    read('../src/features/employees-hr/employees/components/import/ImportDropzone.tsx'),
  ]);
  assert.match(dialog, /createPortal\(/);
  assert.match(dialog, /role="dialog" aria-modal="true" aria-label=\{\$ui\("Import Employee Change Status"\)\}/);
  assert.match(dialog, /z-\[80\][\s\S]*rounded-2xl max-w-7xl w-full max-h-\[94dvh\]/);
  assert.match(dialog, /Template \(\.xlsx\)/);
  assert.match(dialog, /Upload Spreadsheet/);
  assert.match(dialog, /Preview & Confirm/);
  assert.match(dialog, /<ImportDropzone[\s\S]*accept="\.xlsx,\.xls,\.csv"/);
  assert.match(dialog, /commitImport\(parsedRows\)/);
  assert.doesNotMatch(dialog, /max-w-4xl|Need a formatted template with all required columns/);
  assert.match(preview, /Total:|Ready:|Needs Review:/);
  assert.match(preview, /border border-border rounded overflow-hidden/);
  assert.match(dropzone, /accept = "\.xlsx,\.csv"/);
  assert.match(dropzone, /supportText \?\?/);
});

test('employee, change-status and leave filter toggles keep an outline in both states', async () => {
  const leaveFilters = await read('../src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx');
  for (const [source, controls] of [
    [employeeFilters, 'employee-directory-filters'],
    [movementFilters, 'movement-filters'],
    [leaveFilters, 'leave-request-filters'],
  ]) {
    const trigger = outlineTrigger(source, 'showFilters');
    assert.ok(trigger.includes(`aria-controls="${controls}"`));
    assert.match(trigger, /onClick=\{\(\) => setShowFilters\((?:!showFilters|\(open\) => !open)\)\}/);
  }
});

test('employee, change-status and leave export panels use shared dropdown content without fade or scale', async () => {
  const panels = [
    ['employee export', employeeExport],
    ['movement export', movementExport],
    ['leave export', await read('../src/features/leave-holidays/leave/components/LeaveExportMenu.tsx')],
  ];
  for (const [name, source] of panels) {
    assert.match(source, /<DropdownMenuContent\b/, `${name} uses the shared content`);
    const classes = source.match(/<DropdownMenuContent\b[^>]*className="([^"]+)"/)?.[1];
    assert.ok(classes, `${name} content carries visual classes`);
    assert.doesNotMatch(classes, /\b(?:animate-in|fade-in|zoom-in|scale-|duration-100)/, name);
    assert.doesNotMatch(source, /document\.addEventListener/, `${name} drops the custom listener`);
  }
});

test('change-status date filter uses the global 36px rounded-md shape', () => {
  assert.match(movementDate, /h-9[^\n]*rounded-md/);
  assert.doesNotMatch(movementDate, /px-3 py-1 rounded-full/);
});

test('change-status date filter omits day and week presets', async () => {
  const source = await read('../src/features/employees-hr/status-changes/components/filters/dateRangeUtils.ts');
  assert.doesNotMatch(source, /id: "(?:today|this_week|last_week)"/);
  assert.match(source, /id: "all"/);
  assert.match(source, /id: "this_month"/);
  assert.match(source, /id: "custom"/);
});

test('leave requests page uses the shared global filter layout', async () => {
  const leaveFilters = await read('../src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx');
  assert.match(leaveFilters, /<FilterToolbar/);
  assert.match(leaveFilters, /className=\{filterSelectClassName\}/);
  assert.match(leaveFilters, /advancedOpen=\{showFilters\}/);
  assert.match(leaveFilters, /ri-filter-3-line size-4/);
  assert.match(leaveFilters, /Clear Filters/);
  assert.doesNotMatch(leaveFilters, /rounded-xl border border-border p-2/);
});

test('leave filter card mirrors the employee directory card shell', async () => {
  const [leaveFilters, leaveContent] = await Promise.all([
    read('../src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx'),
    read('../src/features/leave-holidays/leave/components/requests/LeaveRequestsTabContent.tsx'),
  ]);
  assert.match(leaveFilters, /<section aria-label=\{\$ui\("Leave Requests"\)\} className="rounded-xl border border-border bg-card shadow-sm">/);
  assert.match(leaveFilters, /<h2 className="text-sm font-semibold text-foreground">/);
  assert.match(leaveFilters, /className="border-b-0"/);
  assert.doesNotMatch(leaveFilters, /overflow-hidden/);
  assert.match(leaveContent, /lg:rounded-xl lg:border lg:border-border lg:bg-card lg:shadow-sm/);
  assert.doesNotMatch(leaveContent, /rounded-3xl|lg:bg-white|lg:shadow-2xs/);
});

test('leave header actions use the employee global buttons', async () => {
  const [leaveHeader, leaveExport, leaveHub] = await Promise.all([
    read('../src/features/leave-holidays/leave/components/LeaveHeader.tsx'),
    read('../src/features/leave-holidays/leave/components/LeaveExportMenu.tsx'),
    read('../src/features/leave-holidays/leave/components/LeaveHubView.tsx'),
  ]);
  assert.match(leaveHeader, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
  assert.match(leaveHeader, /import \{ DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem \}/);
  assert.match(leaveHeader, /<header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">/);
  assert.match(leaveHeader, /className="mb-2 text-xs font-medium tracking-wide text-primary"/);
  assert.match(leaveHeader, /text-2xl font-semibold tracking-tight text-foreground sm:text-3xl/);
  assert.match(leaveHeader, /<DropdownMenuTrigger asChild>\s*<Button type="button">\s*<AppIcon className="ri-add-line size-4" \/>/);
  assert.doesNotMatch(leaveHeader, /rounded-xl text-xs sm:text-sm font-semibold|hover:bg-\[#1d3066\]/);
  assert.doesNotMatch(leaveHeader, /LeaveExportMenu/);
  assert.doesNotMatch(leaveHeader, /Leave Deductions|onOpenLeaveDeductions/);
  assert.doesNotMatch(leaveHub, /onOpenLeaveDeductions/);
  assert.match(leaveHeader, /variant="outline" size="icon" aria-label=\{\$ui\("Leave settings"\)\}/);
  assert.match(leaveHeader, /<AppIcon className="ri-more-line" \/>/);
  const trigger = dropdownTrigger(leaveExport);
  assert.match(trigger, /disabled=\{disabled \|\| targets\.length === 0\}/);
  assert.match(leaveExport, /const targets = \(selectedRequests && selectedRequests\.length > 0\) \? selectedRequests : filteredRequests/);
  assert.match(trigger, /aria-haspopup="menu"/);
  assert.match(trigger, /group-data-\[state=open\]:rotate-180/);
  assert.match(leaveExport, /<DropdownMenuContent\b[^>]*align="end"/);
  assert.doesNotMatch(leaveExport, /setOpen|menuRef|document\.addEventListener/);
  assert.doesNotMatch(leaveExport, /size\?: "default" \| "compact"/);
});

test('leave requests page hides the org filter and keeps the department select', async () => {
  const leaveFilters = await read('../src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx');
  assert.doesNotMatch(leaveFilters, /LeaveOrgFilterDropdown/);
  assert.match(leaveFilters, /aria-label=\{\$ui\("Department"\)\}/);
  assert.match(leaveFilters, /advancedOpen=\{showFilters\}/);
});

test('leave hub omits the summary card strip while preserving navigation tabs', async () => {
  const leaveHub = await read('../src/features/leave-holidays/leave/components/LeaveHubView.tsx');
  assert.doesNotMatch(leaveHub, /LeaveStatsRow/);
  assert.match(leaveHub, /<LeaveTabsBar/);
});

test('leave hub removes balances and entitlements from tabs, panel, and URL state', async () => {
  const [tabs, hub, filters] = await Promise.all([
    read('../src/features/leave-holidays/leave/components/LeaveTabsBar.tsx'),
    read('../src/features/leave-holidays/leave/components/LeaveHubView.tsx'),
    read('../src/features/leave-holidays/leave/hooks/useLeaveFilters.ts'),
  ]);
  assert.doesNotMatch(tabs, /Balances & Entitlements|key: "balances"/);
  assert.doesNotMatch(hub, /LeaveBalancesTabContent|activeTab === "balances"/);
  assert.doesNotMatch(filters, /"requests" \| "balances"|initialTab === "balances"|tabParam === "balances"/);
  assert.match(filters, /else \{\s*setActiveTab\("requests"\);/);
});
