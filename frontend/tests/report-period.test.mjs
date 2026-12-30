import assert from 'node:assert/strict';
import { test } from 'node:test';
import { businessToday, periodRange } from '../src/features/dashboard-analytics-reports/reports/layout/reportPeriod.ts';

test('report periods use Phnom Penh dates and Monday weeks', () => {
  // 18:00 UTC is already the next day in Phnom Penh.
  assert.equal(businessToday(new Date('2026-01-14T18:00:00Z')), '2026-01-15');
  const range = (period, from, to) => periodRange(period, '2026-01-15', from, to);
  assert.deepEqual(range(null), { period: 'month', from: '2026-01-01', to: '2026-01-15' });
  assert.deepEqual(range('week'), { period: 'week', from: '2026-01-12', to: '2026-01-15' });
  assert.deepEqual(range('last-month'), { period: 'last-month', from: '2025-12-01', to: '2025-12-31' });
  assert.deepEqual(range('custom', '2025-09-02', '2025-09-30'), { period: 'custom', from: '2025-09-02', to: '2025-09-30' });
  assert.equal(range('custom', '2025-09-30', '2025-09-02').period, 'month');
});
