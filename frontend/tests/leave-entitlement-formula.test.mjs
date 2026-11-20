import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const resolverPath = 'features/leave-holidays/leave/hooks/leaveEntitlementResolver.ts';

function loadResolver() {
  const cache = new Map();
  function load(path) {
    path = resolve(src, path);
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function('exports', 'require', compiled)(exports, (name) => {
      if (name.startsWith('.')) return load(resolve(dirname(path), name) + '.ts');
      // The resolver only needs the slug helper; its API client is browser-only.
      if (name === '@/shared/lib/apiClient') return { api: {} };
      if (name.startsWith('@/')) return load(name.slice(2) + '.ts');
      throw new Error(`Unexpected dependency ${name}`);
    });
    return exports;
  }
  return load(resolverPath);
}

const { resolveEmployeeEntitlement } = loadResolver();
const YEAR = 2026;

const employee = (overrides = {}) => ({
  id: 'emp-1', join_date: null, start_date: null, contract_type: 'PERMANENT (UDC)',
  annual_leave_days: 18, gender: 'Female', ...overrides,
});

const entitlementFor = (emp, type = 'annual', policies = []) =>
  resolveEmployeeEntitlement({
    employeeId: emp.id,
    type,
    employees: [emp],
    myEmployee: null,
    leaveTypePolicies: policies,
    currentYear: YEAR,
  });

test('join month prorates by compensable days and the remaining months accrue 1.5', () => {
  // 13 Jul 2026: 19 compensable days (1.0) + Aug..Dec (5 x 1.5) = 8.5
  assert.equal(entitlementFor(employee({ join_date: '2026-07-13' })), 8.5);
  // 2 Feb 2026: 27 compensable days (1.5) + Mar..Dec (10 x 1.5) = 16.5
  assert.equal(entitlementFor(employee({ join_date: '2026-02-02' })), 16.5);
  // 24 Sep 2026: 7 compensable days (0) + Oct..Dec (3 x 1.5) = 4.5
  assert.equal(entitlementFor(employee({ join_date: '2026-09-24' })), 4.5);
});

test('a join date in a previous year yields the full base plus seniority days', () => {
  const joined2023 = employee({ join_date: '2023-09-01' });
  const expected = 18 + Math.floor(Math.max(0, new Date().getFullYear() - 2023) / 3);
  assert.equal(entitlementFor(joined2023), expected);
});

test('internship and trainee contracts get no annual leave', () => {
  assert.equal(entitlementFor(employee({ join_date: '2026-01-05', contract_type: 'Internship' })), 0);
  assert.equal(entitlementFor(employee({ join_date: '2026-01-05', contract_type: 'Trainee' })), 0);
});

test('gender gates maternity and paternity', () => {
  const male = employee({ join_date: '2026-01-05', gender: 'Male' });
  const female = employee({ join_date: '2026-01-05', gender: 'Female' });
  assert.equal(entitlementFor(male, 'maternity'), 0);
  assert.equal(entitlementFor(male, 'paternity'), 3);
  assert.equal(entitlementFor(female, 'maternity'), 90);
  assert.equal(entitlementFor(female, 'paternity'), 0);
});

test('unpaid leave never consumes an allowance', () => {
  assert.equal(entitlementFor(employee({ join_date: '2026-01-05' }), 'unpaid'), 0);
});

test('configured per-type default days override the built-in fallback', () => {
  const policies = [{ type: 'sick', default_days: 12 }, { type: 'special', default_days: 4 }];
  assert.equal(entitlementFor(employee({ join_date: '2026-01-05' }), 'sick', policies), 12);
  assert.equal(entitlementFor(employee({ join_date: '2026-01-05' }), 'special', policies), 4);
});
