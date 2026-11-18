import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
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

test('employee and change-status export triggers use the shared global button', () => {
  for (const source of [employeeExport, movementExport]) {
    assert.match(source, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
    assert.match(source, /<Button[\s\S]*variant=\{open \? "secondary" : "outline"\}[\s\S]*size="sm"/);
    assert.match(source, /aria-haspopup="menu"/);
    assert.match(source, /aria-expanded=\{open\}/);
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
  const [leaveFilters, leaveOrg] = await Promise.all([
    read('../src/features/leave-holidays/leave/components/requests/LeaveFilterBar.tsx'),
    read('../src/features/leave-holidays/leave/components/requests/LeaveOrgFilterDropdown.tsx'),
  ]);
  assert.match(leaveFilters, /<FilterToolbar/);
  assert.match(leaveFilters, /className=\{filterSelectClassName\}/);
  assert.match(leaveFilters, /advancedOpen=\{showFilters\}/);
  assert.match(leaveFilters, /ri-filter-3-line size-4/);
  assert.match(leaveFilters, /Clear Filters/);
  assert.doesNotMatch(leaveFilters, /rounded-xl border border-border p-2/);
});

test('leave org filter exposes the employee global categories', async () => {
  const leaveOrg = await read('../src/features/leave-holidays/leave/components/requests/LeaveOrgFilterDropdown.tsx');
  assert.match(leaveOrg, /EmployeesFilterFlyoutPanel/);
  for (const label of ['BU', 'Site', 'Division', 'Department', 'Position']) {
    assert.match(leaveOrg, new RegExp(`label: "${label}"`));
  }
  assert.match(leaveOrg, /setBuFilter/);
  assert.match(leaveOrg, /setSiteFilter/);
});
