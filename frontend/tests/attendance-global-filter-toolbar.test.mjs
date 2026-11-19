import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const base = '../src/features/attendance-scheduling/attendance-logs';
const [recordsBar, timeToolbar, timeFilters, timeTable, flyout] = await Promise.all([
  read(`${base}/components/AttendanceControlBar.tsx`),
  read(`${base}/components/time-requests/TimeRequestToolbar.tsx`),
  read(`${base}/components/time-requests/TimeRequestListFilters.tsx`),
  read(`${base}/components/time-requests/TimeRequestsTableView.tsx`),
  read(`${base}/components/time-requests/useTimeRequestFilterOptions.ts`),
]);

test('attendance records and time requests use the shared global filter layout', () => {
  for (const source of [recordsBar, timeToolbar]) {
    assert.match(source, /<FilterToolbar/);
    assert.match(source, /rounded-xl border border-border bg-card shadow-sm/);
    const trigger = (source.match(/<Button\b[\s\S]*?<\/Button>/g) || [])
      .find(button => button.includes('aria-expanded={showFilters}'));
    assert.ok(trigger, 'filter trigger exposes showFilters');
    assert.match(trigger, /variant="outline"/);
    assert.match(trigger, /onClick=\{\(\) => setShowFilters\(\(open\) => !open\)\}/);
    assert.match(source, /ri-filter-3-line size-4/);
    assert.match(source, /Clear Filters/);
  }
});

test('attendance export keeps its outline trigger and static panel', async () => {
  const source = await read(`${base}/components/AttendanceExportMenu.tsx`);
  const trigger = (source.match(/<Button\b[\s\S]*?<\/Button>/g) || [])
    .find(button => button.includes('aria-expanded={open}'));
  assert.ok(trigger, 'export trigger exposes open');
  assert.match(trigger, /variant="outline"/);
  assert.match(trigger, /size="sm"/);
  assert.match(trigger, /aria-haspopup="menu"/);
  assert.match(trigger, /onClick=\{\(\) => setOpen\(\(prev\) => !prev\)\}/);
  const classes = source.match(/className="(absolute [^"]+)"/)?.[1];
  assert.ok(classes, 'export panel remains positioned');
  assert.doesNotMatch(classes, /\b(?:animate-in|fade-in|zoom-in|scale-|duration-100)/);
});

test('time request toolbar mirrors the employee filter structure', () => {
  assert.match(timeToolbar, /advancedOpen=\{showFilters\}/);
  assert.match(timeToolbar, /advancedId="time-request-filters"/);
  assert.match(timeToolbar, /aria-controls="time-request-filters"/);
  assert.match(timeToolbar, /quickFilters=\{<>[\s\S]*TimeRequestListFilters[\s\S]*Clear Filters/);
  assert.match(timeToolbar, /advancedFilters=\{\s*<FilterFlyoutMenu/);
  assert.match(timeToolbar, /variant="outline" size="sm" onClick=\{handleExport\}/);
  assert.doesNotMatch(timeToolbar, /rounded-2xl|bg-white/);
});

test('time request filter chips use the global 36px control shape', () => {
  assert.match(timeFilters, /const chipClassName =\s*\n?\s*"flex h-9 items-center gap-1\.5 rounded-md border/);
  assert.doesNotMatch(timeFilters, /rounded-full/);
  assert.doesNotMatch(timeFilters, /pillActiveClass|pillBaseClass/);
  assert.match(timeFilters, /<Button[\s\S]*onClick=\{applyDate\}/);
});

test('time request org filters derive their options for the shared flyout', () => {
  assert.match(flyout, /export function useTimeRequestFilterOptions/);
  for (const key of ['branches', 'workLocations', 'divisions', 'departments', 'positions', 'employeeTypes', 'employeeLevels', 'statusOptions']) {
    assert.match(flyout, new RegExp(`${key}[,:]`));
  }
});

test('time request table card matches the global card shell', () => {
  assert.match(timeTable, /overflow-hidden rounded-xl border border-border bg-card shadow-sm/);
  assert.doesNotMatch(timeTable, /bg-white rounded-2xl/);
});
