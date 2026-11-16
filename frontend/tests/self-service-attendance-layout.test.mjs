import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

const checkInTab = read('src/features/self-service/components/CheckInTab.tsx');
const tabContent = read('src/features/self-service/components/TabContent.tsx');
const monthStats = read('src/features/self-service/components/checkin/MonthStatsCard.tsx');
const last7Days = read('src/features/self-service/components/checkin/Last7DaysCard.tsx');
const history = read('src/features/self-service/components/checkin/AttendanceHistoryCard.tsx');
const recordRow = read('src/features/self-service/components/attendance/AttendanceRecordRow.tsx');

test('My Attendance follows the summary, seven-day, daily-record order from the reference', () => {
  assert.ok(checkInTab.indexOf('<MonthStatsCard') < checkInTab.indexOf('<Last7DaysCard'));
  assert.ok(checkInTab.indexOf('<Last7DaysCard') < checkInTab.indexOf('<AttendanceHistoryCard'));
  assert.match(checkInTab, /<AttendanceHistoryCard[\s\S]*records=\{d\.records\}[\s\S]*totalHoursFormatted=\{d\.totalHoursFormatted\}/);
  assert.doesNotMatch(tabContent, /AttendanceTab/);
});

test('the removed duplicate monthly view and KPI cards stay out of self-service', () => {
  for (const path of [
    'src/features/self-service/components/AttendanceTab.tsx',
    'src/features/self-service/components/attendance/AttendanceStatsSummary.tsx',
    'src/features/self-service/hooks/useAttendanceTabRecords.ts',
  ]) {
    assert.equal(existsSync(new URL(path, root)), false, `${path} should remain removed`);
  }
});

test('attendance components use their original semantic corner styles', () => {
  assert.match(monthStats, /rounded-xl/);
  assert.match(last7Days, /rounded-xl/);
  assert.match(last7Days, /rounded-lg/);
  assert.match(history, /rounded-xl/);
  assert.match(history, /rounded-full/);
  assert.match(recordRow, /rounded-lg/);
  assert.doesNotMatch([monthStats, last7Days, history, recordRow].join('\n'), /rounded-\[12px\]|data-self-service-seam/);
  assert.match(history, /\{displayTotal\}\{\$ui\("total"\)\}/);
  assert.match(history, /\{records\.length\}/);
});

test('daily records use the reference table sizing and neutral incomplete-row display', () => {
  assert.match(history, /min-h-10/);
  assert.match(history, /min-h-9/);
  assert.match(recordRow, /min-h-\[58px\]/);
  assert.match(recordRow, /text-xs/);
  assert.doesNotMatch(recordRow, /min-h-\[74px\]/);
  assert.match(recordRow, /isLast/);
  assert.doesNotMatch(recordRow, /isToday|\$ui\("Today"\)|\$ui\("Working"\)/);
});
