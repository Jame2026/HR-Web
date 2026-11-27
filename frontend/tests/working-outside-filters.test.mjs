import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
const code = ts.transpileModule(readFileSync(new URL('../src/features/working-outside/hooks/filterOutsideRecords.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exports = {};
new Function('exports', code)(exports);
const { filterOutsideRecords } = exports;
const rows = [
  { id: 'in', work_status: 'checked_in', work_type: 'Client Visit', mission_for: 'daily', work_date: '2026-11-27', employees: { first_name: 'Alice' } },
  { id: 'out', work_status: 'checked_out', work_type: 'Client Visit', mission_for: 'hourly', work_date: '2026-11-26', employees: { first_name: 'Bob' } },
  { id: 'pending', status: 'pending', work_type: 'Other', mission_for: 'half_day', work_date: '2026-11-27' },
];
const all = { start: '', end: '', label: 'All Time' };
test('working outside status distinguishes checked in, checked out and legacy approval states', () => {
  const selected = status => filterOutsideRecords(rows, '', 'all', status, all, '').map(row => row.id);
  assert.deepEqual(selected('checked_in'), ['in']);
  assert.deepEqual(selected('checked_out'), ['out']);
  assert.deepEqual(selected('pending'), ['pending']);
  assert.deepEqual(selected('approved'), ['in', 'out']);
  assert.deepEqual(selected('all'), ['in', 'out', 'pending']);
});
test('type, work period, date and search combine to filter working outside records', () => {
  assert.deepEqual(filterOutsideRecords(rows, 'Client Visit', 'daily', 'checked_in', { start: '2026-11-27', end: '2026-11-27' }, 'Alice').map(row => row.id), ['in']);
  assert.deepEqual(filterOutsideRecords(rows, 'Client Visit', 'hourly', 'all', all, 'Bob').map(row => row.id), ['out']);
  assert.deepEqual(filterOutsideRecords(rows, '', 'all', 'checked_out', { start: '2026-11-27', end: '2026-11-27' }, ''), []);
});
