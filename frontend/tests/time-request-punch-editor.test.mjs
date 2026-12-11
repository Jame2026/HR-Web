import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRequestedPunch, getRequestedPunchRemarks, isRequestedPunchEnabled } from '../src/features/attendance-scheduling/attendance-logs/components/time-requests/timeRequestViewUtils.ts';

test('schedule defaults do not enable missing punches; existing punches enable only their section', () => {
  const row = { originalClockIn: 'N/A', originalClockOut: 'N/A', newClockIn: '08:00', newClockOut: '17:00' };
  assert.equal(isRequestedPunchEnabled(row, 'in'), false);
  assert.equal(isRequestedPunchEnabled(row, 'out'), false);
  assert.equal(isRequestedPunchEnabled({ ...row, originalClockIn: '08:02' }, 'in'), true);
  assert.equal(isRequestedPunchEnabled({ ...row, originalClockIn: '08:02' }, 'out'), false);
  assert.equal(isRequestedPunchEnabled({ ...row, originalClockOut: '17:00' }, 'out'), true);
});

test('saved checkbox choices take priority when reopening the editor', () => {
  assert.equal(isRequestedPunchEnabled({ originalClockIn: 'N/A', clockInEnabled: true }, 'in'), true);
  assert.equal(isRequestedPunchEnabled({ originalClockOut: '17:00', clockOutEnabled: false }, 'out'), false);
});

test('requested punch summaries handle missing punches, midnight, noon and afternoon', () => {
  assert.equal(formatRequestedPunch(''), 'N/A');
  assert.equal(formatRequestedPunch('00:05'), '12:05 AM');
  assert.equal(formatRequestedPunch('08:02'), '8:02 AM');
  assert.equal(formatRequestedPunch('12:00'), '12:00 PM');
  assert.equal(formatRequestedPunch('17:12'), '5:12 PM');
});

test('submission retains row remarks and enabled punch remarks without sending disabled punch remarks', () => {
  const row = { remark: ' Correction ', newClockIn: '08:02', newClockOut: '12:00', clockInRemark: ' Missed in ', clockOutRemark: ' Missed out ' };
  assert.equal(getRequestedPunchRemarks(row), 'Correction\nClock In: Missed in\nClock Out: Missed out');
  assert.equal(getRequestedPunchRemarks({ ...row, newClockOut: '' }), 'Correction\nClock In: Missed in');
  assert.equal(getRequestedPunchRemarks({ ...row, remark: '', newClockIn: '' }), 'Clock Out: Missed out');
});
