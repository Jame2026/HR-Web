import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)), configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { timelineDays, timelineRecords } = await server.ssrLoadModule('/src/features/system-admin-audit/recycle-bin/timeline.ts');
const record = (id, time, deleted_by = 'Tester', table = 'leave_requests') => ({
  table, id, deleted_by, deleted_at: `2026-12-25T${time}Z`,
});

test('newest first in Phnom Penh, grouped by deleter and minute, not exact seconds', () => {
  const rows = [record(1, '09:16:00', 'Khoeurn'), record(2, '09:24:59'), record(3, '09:25:03'),
    record(4, '09:24:20'), record(5, '09:25:58'), record(6, '09:24:00')];
  const days = timelineDays(timelineRecords(rows), 20);
  assert.equal(days.length, 1);
  assert.equal(days[0].heading, 'Friday, 25 December 2026');
  assert.deepEqual(days[0].groups.map(g => [g.user, g.time, g.items.map(i => i.id)]), [
    ['Tester', '04:25 pm', [5, 3]], ['Tester', '04:24 pm', [2, 4, 6]], ['Khoeurn', '04:16 pm', [1]],
  ]);
});

test('split pages merge interleaved groups without exposing hidden rows or repeating table/id pairs', () => {
  const first = record(1, '09:25:50');
  const other = record(2, '09:25:40', 'Khoeurn');
  const last = record(1, '09:25:10', 'Tester', 'missions');
  const records = timelineRecords([first, other, record('1', '09:25:30'), last]);
  assert.equal(records.length, 3);
  const page = limit => timelineDays(records, limit)[0].groups.map(g => g.items);
  assert.deepEqual(page(2), [[first], [other]]);
  assert.deepEqual(page(4), [[first, last], [other]]);
});

test('day changes at Phnom Penh midnight, including timestamps with explicit offsets', () => {
  const rows = [record(1, '16:59:59'), { ...record(2), deleted_at: '2026-12-26T00:00:00+07:00' }];
  assert.deepEqual(timelineDays(timelineRecords(rows), 2).map(d => d.heading),
    ['Saturday, 26 December 2026', 'Friday, 25 December 2026']);
});
