import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const readSource = (relativePath) =>
  readFileSync(new URL(`../src/${relativePath}`, import.meta.url), 'utf8');

const typesSource = readSource('features/attendance-scheduling/schedule-templates/types.ts');
const totalsSource = readSource('features/attendance-scheduling/schedule-templates/scheduleTemplateTotals.ts');
const formSource = readSource('features/attendance-scheduling/schedule-templates/CreateScheduleTemplateForm.tsx');
const infoCardSource = readSource('features/attendance-scheduling/schedule-templates/TemplateInfoCard.tsx');
const tableRowSource = readSource('features/attendance-scheduling/schedule-templates/ScheduleTemplateTableRow.tsx');

test('schedule templates persist optional custom totals', () => {
  assert.match(typesSource, /day_off_weekend\?: number/);
  assert.match(typesSource, /working_days\?: number/);
  assert.match(formSource, /day_off_weekend: dayOffWeekend/);
  assert.match(formSource, /working_days: workingDays/);
});

test('create and edit forms expose both totals as editable numeric fields', () => {
  assert.match(infoCardSource, /id="schedule-day-off-weekend"/);
  assert.match(infoCardSource, /id="schedule-working-days"/);
  assert.equal((infoCardSource.match(/type="number"/g) || []).length, 2);
  assert.equal((infoCardSource.match(/step="0\.5"/g) || []).length, 2);
  assert.match(formSource, /setTotalsAreManual\(true\)/);
  assert.match(formSource, /onResetTotals=\{handleResetTotals\}/);
});

test('older templates retain calculated totals until users override them', () => {
  assert.match(totalsSource, /calculateScheduleTemplateTotals/);
  assert.match(totalsSource, /readSavedTotal\(template\.day_off_weekend\) \?\? calculated\.dayOffWeekend/);
  assert.match(totalsSource, /readSavedTotal\(template\.working_days\) \?\? calculated\.workingDays/);
  assert.match(tableRowSource, /resolveScheduleTemplateTotals\(item\)/);
  assert.match(tableRowSource, /\{dayOffWeekend\}/);
  assert.match(tableRowSource, /\{workingDays\}/);
});
