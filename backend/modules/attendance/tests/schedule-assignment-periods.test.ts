import assert from 'node:assert/strict';
import test from 'node:test';
import { Prisma } from '@prisma/client';
import {
  addDaysIso,
  replaceRosters,
} from '../services/schedule-template-assignments.service.js';
import { ScheduleTemplateService } from '../services/schedule-template.service.js';
import { applyJsonTemplatePeriod, findJsonEmployeePeriod } from '../services/schedule-template-json-periods.js';
import { resolveTemplateForEmployeeDate } from '../../../../frontend/src/features/attendance-scheduling/schedule-templates/assignmentOwnership.js';

const TEMPLATE_A = '11111111-1111-4111-8111-111111111111';
const TEMPLATE_B = '22222222-2222-4222-8222-222222222222';
const EMPLOYEE_1 = '33333333-3333-4333-8333-333333333333';

interface Row {
  template_id: string;
  employee_id: string;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  deleted_at: Date | null;
}

function createFakeScheduleDb(initialRows: Row[]) {
  const rows: Row[] = initialRows.map((row) => ({ ...row }));
  let settingValue: string | null = null;

  const matchesActive = (row: Row) => row.is_active && row.deleted_at === null;
  const assertConstraints = () => {
    const openByEmployee = new Set<string>();
    const periodKeys = new Set<string>();
    for (const row of rows) {
      const key = `${row.template_id}:${row.employee_id}:${row.effective_from}`;
      assert.equal(periodKeys.has(key), false, `Duplicate uq_template_employee_period: ${key}`);
      periodKeys.add(key);
      if (row.effective_to !== null) {
        assert.ok(row.effective_to >= row.effective_from, `Invalid range ${row.effective_from}..${row.effective_to}`);
      }
      if (matchesActive(row) && row.effective_to === null) {
        assert.equal(
          openByEmployee.has(row.employee_id),
          false,
          `Duplicate uniq_open_active_template_per_employee for ${row.employee_id}`,
        );
        openByEmployee.add(row.employee_id);
      }
    }
  };

  const flattenSql = (strings: TemplateStringsArray, args: unknown[]): { sql: string; values: unknown[] } => {
    let sql = '';
    const values: unknown[] = [];
    const appendValue = (val: unknown) => {
      if (val && typeof val === 'object' && 'strings' in val && 'values' in val) {
        const nested = val as Prisma.Sql;
        const inner = flattenSql(nested.strings as unknown as TemplateStringsArray, nested.values);
        sql += inner.sql;
        values.push(...inner.values);
      } else {
        sql += '?';
        values.push(val);
      }
    };
    for (let i = 0; i < strings.length; i++) {
      sql += strings[i];
      if (i < args.length) appendValue(args[i]);
    }
    return { sql, values };
  };

  const parseArrayArg = (values: unknown[], sql: string, marker: string): string[] => {
    const idx = sql.indexOf(marker);
    if (idx === -1) return [];
    const endIdx = sql.indexOf(']', idx);
    if (endIdx === -1) return [];
    const before = sql.slice(0, idx);
    const inside = sql.slice(idx, endIdx);
    const startParam = (before.match(/\?/g) ?? []).length;
    const count = (inside.match(/\?/g) ?? []).length;
    return values.slice(startParam, startParam + count).map(String);
  };

  const parseScalar = (values: unknown[], sql: string, marker: string): unknown => {
    const idx = sql.indexOf(marker);
    if (idx === -1) return undefined;
    const before = sql.slice(0, idx + marker.length);
    const paramIndex = (before.match(/\?/g) ?? []).length;
    return values[paramIndex];
  };

  const extractValuesRows = (values: unknown[]): Array<[string, string, string, string | null]> => {
    const out: Array<[string, string, string, string | null]> = [];
    for (let i = 0; i + 3 < values.length; i += 4) {
      out.push([String(values[i]), String(values[i + 1]), String(values[i + 2]), values[i + 3] == null ? null : String(values[i + 3])]);
    }
    return out;
  };

  const tx = {
    async $queryRaw(strings: TemplateStringsArray, ...args: unknown[]) {
      const { sql, values } = flattenSql(strings, args);
      if (sql.includes('SELECT template_id, employee_id, effective_from, effective_to')) {
        if (sql.includes('employee_id = ANY')) {
          const empIds = new Set(parseArrayArg(values, sql, 'employee_id = ANY(ARRAY['));
          const effectiveTo = String(parseScalar(values, sql, 'effective_from <= '));
          const effectiveFrom = String(parseScalar(values, sql, 'effective_to >= '));
          const exclude = sql.includes('AND template_id <> ') ? String(parseScalar(values, sql, 'AND template_id <> ')) : null;
          return rows.filter((row) =>
            matchesActive(row)
            && empIds.has(row.employee_id)
            && row.effective_from <= effectiveTo
            && (row.effective_to === null || row.effective_to >= effectiveFrom)
            && (!exclude || row.template_id !== exclude),
          );
        }
        if (sql.includes('WHERE template_id = ') && sql.includes('effective_from <= ')) {
          const templateId = String(parseScalar(values, sql, 'WHERE template_id = '));
          const effectiveTo = String(parseScalar(values, sql, 'effective_from <= '));
          const effectiveFrom = String(parseScalar(values, sql, 'effective_to >= '));
          const keepIds = sql.includes('employee_id <> ALL')
            ? new Set(parseArrayArg(values, sql, 'employee_id <> ALL(ARRAY['))
            : new Set<string>();
          return rows.filter((row) =>
            matchesActive(row)
            && row.template_id === templateId
            && row.effective_from <= effectiveTo
            && (row.effective_to === null || row.effective_to >= effectiveFrom)
            && !keepIds.has(row.employee_id),
          );
        }
        if (sql.includes('template_id = ANY')) {
          const templateIds = new Set(parseArrayArg(values, sql, 'template_id = ANY(ARRAY['));
          return rows.filter((row) => matchesActive(row) && templateIds.has(row.template_id));
        }
      }
      if (sql.includes('SELECT DISTINCT template_id, employee_id')) {
        const templateIds = new Set(parseArrayArg(values, sql, 'template_id = ANY(ARRAY['));
        const onDate = String(parseScalar(values, sql, 'effective_from <= '));
        return rows.filter((row) =>
          matchesActive(row)
          && templateIds.has(row.template_id)
          && row.effective_from <= onDate
          && (row.effective_to === null || row.effective_to >= onDate),
        );
      }
      return [];
    },

    async $executeRaw(strings: TemplateStringsArray, ...args: unknown[]) {
      const { sql, values } = flattenSql(strings, args);
      if (sql.includes('INSERT INTO public.schedule_template_assignments')) {
        const wanted = extractValuesRows(values);
        for (const [template_id, employee_id, effective_from, effective_to] of wanted) {
          const existing = rows.find(
            (r) => r.template_id === template_id && r.employee_id === employee_id && r.effective_from === effective_from,
          );
          if (existing) {
            existing.effective_to = effective_to;
            existing.is_active = true;
            existing.deleted_at = null;
          } else {
            rows.push({ template_id, employee_id, effective_from, effective_to, is_active: true, deleted_at: null });
          }
        }
        assertConstraints();
        return wanted.length;
      }

      if (sql.includes('SET effective_to = ')) {
        const newEnd = String(parseScalar(values, sql, 'SET effective_to = '));
        if (sql.includes('WHERE template_id = ')) {
          const templateId = String(parseScalar(values, sql, 'WHERE template_id = '));
          const before = String(parseScalar(values, sql, 'AND effective_from < '));
          const openOnly = sql.includes('AND effective_to IS NULL');
          const empIn = sql.includes('employee_id = ANY')
            ? new Set(parseArrayArg(values, sql, 'employee_id = ANY(ARRAY['))
            : null;
          const keepIds = sql.includes('employee_id <> ALL')
            ? new Set(parseArrayArg(values, sql, 'employee_id <> ALL(ARRAY['))
            : new Set<string>();
          for (const row of rows) {
            if (!matchesActive(row) || row.template_id !== templateId || row.effective_from >= before) continue;
            if (empIn && !empIn.has(row.employee_id)) continue;
            if (keepIds.has(row.employee_id)) continue;
            if (openOnly ? row.effective_to === null : (row.effective_to === null || row.effective_to >= addDaysIso(newEnd, 1))) {
              row.effective_to = newEnd;
            }
          }
        } else if (sql.includes('employee_id = ANY')) {
          const empIds = new Set(parseArrayArg(values, sql, 'employee_id = ANY(ARRAY['));
          const before = String(parseScalar(values, sql, 'AND effective_from < '));
          const exclude = sql.includes('AND template_id <> ') ? String(parseScalar(values, sql, 'AND template_id <> ')) : null;
          for (const row of rows) {
            if (!matchesActive(row) || !empIds.has(row.employee_id) || row.effective_from >= before) continue;
            if (exclude && row.template_id === exclude) continue;
            if (row.effective_to === null || row.effective_to >= addDaysIso(newEnd, 1)) {
              row.effective_to = newEnd;
            }
          }
        }
        return 1;
      }

      if (sql.includes('SET is_active = false, deleted_at = now()')) {
        if (sql.includes('WHERE template_id = ')) {
          const templateId = String(parseScalar(values, sql, 'WHERE template_id = '));
          const from = String(parseScalar(values, sql, 'AND effective_from >= '));
          const to = sql.includes('AND effective_from <= ') ? String(parseScalar(values, sql, 'AND effective_from <= ')) : null;
          const keepIds = sql.includes('employee_id <> ALL')
            ? new Set(parseArrayArg(values, sql, 'employee_id <> ALL(ARRAY['))
            : new Set<string>();
          for (const row of rows) {
            if (row.template_id !== templateId || row.effective_from < from) continue;
            if (to && row.effective_from > to) continue;
            if (keepIds.has(row.employee_id)) continue;
            row.is_active = false;
            row.deleted_at = new Date();
          }
        } else if (sql.includes('employee_id = ANY')) {
          const empIds = new Set(parseArrayArg(values, sql, 'employee_id = ANY(ARRAY['));
          const from = String(parseScalar(values, sql, 'AND effective_from >= '));
          const to = sql.includes('AND effective_from <= ') ? String(parseScalar(values, sql, 'AND effective_from <= ')) : null;
          const exclude = sql.includes('AND template_id <> ') ? String(parseScalar(values, sql, 'AND template_id <> ')) : null;
          for (const row of rows) {
            if (!matchesActive(row) || !empIds.has(row.employee_id) || row.effective_from < from) continue;
            if (to && row.effective_from > to) continue;
            if (exclude && row.template_id === exclude) continue;
            row.is_active = false;
            row.deleted_at = new Date();
          }
        }
        return 1;
      }

      return 0;
    },

    system_settings: {
      async findUnique() {
        return settingValue === null ? null : { value: settingValue };
      },
      async upsert({ update, create }: { create: { value: string }; update: { value: string } }) {
        settingValue = settingValue === null ? create.value : update.value;
        return { value: settingValue };
      },
    },
    schedule_templates: {
      async findMany() {
        return [
          { id: TEMPLATE_A, title: 'Normal', status: 'Active' },
          { id: TEMPLATE_B, title: 'December Special', status: 'Active' },
        ];
      },
      async findFirst({ where }: { where: { id?: string } }) {
        return where.id === TEMPLATE_A
          ? { id: TEMPLATE_A, title: 'Normal', status: 'Active', days: null, monday: '0817', tuesday: '0817', wednesday: '0817', thursday: '0817', friday: '0817', saturday: '0812', sunday: 'OFF' }
          : { id: TEMPLATE_B, title: 'December Special', status: 'Active', days: null, monday: '0907', tuesday: '0907', wednesday: '0907', thursday: '0907', friday: '0907', saturday: '0901', sunday: 'OFF' };
      },
    },
    shift_assignments: {
      async updateMany() { return { count: 0 }; },
      async create() { return {}; },
    },
    shifts: {
      async findMany() { return []; },
    },
  };

  return {
    rows,
    getSetting: () => settingValue,
    tx: tx as unknown as Prisma.TransactionClient,
    db: {
      ...tx,
      $transaction: async <T>(fn: (client: Prisma.TransactionClient) => Promise<T>) => fn(tx as unknown as Prisma.TransactionClient),
    } as unknown as ConstructorParameters<typeof ScheduleTemplateService>[0],
  };
}

function activePeriodsFor(rows: Row[], employeeId: string) {
  return rows
    .filter((row) => row.is_active && row.deleted_at === null && row.employee_id === employeeId)
    .sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    .map((r) => ({ template_id: r.template_id, from: r.effective_from, to: r.effective_to }));
}

test('bounded monthly change preserves previous month and resumes next month', async () => {
  const fake = createFakeScheduleDb([
    { template_id: TEMPLATE_A, employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: null, is_active: true, deleted_at: null },
  ]);

  await replaceRosters(fake.tx, [{
    templateId: TEMPLATE_B,
    employeeIds: [EMPLOYEE_1],
    isActive: true,
    effectiveFrom: '2026-12-01',
    effectiveTo: '2026-12-31',
  }]);

  assert.deepEqual(activePeriodsFor(fake.rows, EMPLOYEE_1), [
    { template_id: TEMPLATE_A, from: '2000-01-01', to: '2026-11-30' },
    { template_id: TEMPLATE_B, from: '2026-12-01', to: '2026-12-31' },
    { template_id: TEMPLATE_A, from: '2027-01-01', to: null },
  ]);

  // Re-saving the same temporary period is idempotent.
  await replaceRosters(fake.tx, [{
    templateId: TEMPLATE_B,
    employeeIds: [EMPLOYEE_1],
    isActive: true,
    effectiveFrom: '2026-12-01',
    effectiveTo: '2026-12-31',
  }]);

  assert.deepEqual(activePeriodsFor(fake.rows, EMPLOYEE_1), [
    { template_id: TEMPLATE_A, from: '2000-01-01', to: '2026-11-30' },
    { template_id: TEMPLATE_B, from: '2026-12-01', to: '2026-12-31' },
    { template_id: TEMPLATE_A, from: '2027-01-01', to: null },
  ]);

  // Frontend resolver picks A for Nov, B for Dec, A for Jan.
  const templates = [
    {
      id: TEMPLATE_A,
      title: 'Normal',
      status: 'Active' as const,
      days: { mon: '0817', tue: '0817', wed: '0817', thu: '0817', fri: '0817', sat: '0812', sun: 'OFF' },
      total_employee: 0,
      assigned_employee_ids: [],
      assignment_periods: [
        { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30' },
        { employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null },
      ],
    },
    {
      id: TEMPLATE_B,
      title: 'December Special',
      status: 'Active' as const,
      days: { mon: '0907', tue: '0907', wed: '0907', thu: '0907', fri: '0907', sat: '0901', sun: 'OFF' },
      total_employee: 1,
      assigned_employee_ids: [EMPLOYEE_1],
      assignment_periods: [
        { employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31' },
      ],
    },
  ];
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2026-11-15')?.id, TEMPLATE_A);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2026-11-30')?.id, TEMPLATE_A);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2026-12-01')?.id, TEMPLATE_B);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2026-12-22')?.id, TEMPLATE_B);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2026-12-31')?.id, TEMPLATE_B);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2027-01-01')?.id, TEMPLATE_A);
  assert.equal(resolveTemplateForEmployeeDate(templates, EMPLOYEE_1, '2027-01-15')?.id, TEMPLATE_A);
});

test('bounded change inside an existing bounded range splits both ends', async () => {
  const fake = createFakeScheduleDb([
    { template_id: TEMPLATE_A, employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31', is_active: true, deleted_at: null },
  ]);

  await replaceRosters(fake.tx, [{
    templateId: TEMPLATE_B,
    employeeIds: [EMPLOYEE_1],
    isActive: true,
    effectiveFrom: '2026-12-10',
    effectiveTo: '2026-12-20',
  }]);

  assert.deepEqual(activePeriodsFor(fake.rows, EMPLOYEE_1), [
    { template_id: TEMPLATE_A, from: '2026-12-01', to: '2026-12-09' },
    { template_id: TEMPLATE_B, from: '2026-12-10', to: '2026-12-20' },
    { template_id: TEMPLATE_A, from: '2026-12-21', to: '2026-12-31' },
  ]);
});

test('permanent change (no effectiveTo) does not resume old schedule', async () => {
  const fake = createFakeScheduleDb([
    { template_id: TEMPLATE_A, employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: null, is_active: true, deleted_at: null },
  ]);

  await replaceRosters(fake.tx, [{
    templateId: TEMPLATE_B,
    employeeIds: [EMPLOYEE_1],
    isActive: true,
    effectiveFrom: '2026-12-01',
    effectiveTo: null,
  }]);

  assert.deepEqual(activePeriodsFor(fake.rows, EMPLOYEE_1), [
    { template_id: TEMPLATE_A, from: '2000-01-01', to: '2026-11-30' },
    { template_id: TEMPLATE_B, from: '2026-12-01', to: null },
  ]);
});

test('saveSetting preserves assignment_periods from relational store', async () => {
  const fake = createFakeScheduleDb([
    { template_id: TEMPLATE_A, employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30', is_active: true, deleted_at: null },
    { template_id: TEMPLATE_B, employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31', is_active: true, deleted_at: null },
    { template_id: TEMPLATE_A, employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null, is_active: true, deleted_at: null },
  ]);

  const service = new ScheduleTemplateService(fake.db);
  await service.saveSetting('schedule_templates', JSON.stringify([
    { id: TEMPLATE_A, title: 'Normal', status: 'Active', assigned_employee_ids: [] },
    { id: TEMPLATE_B, title: 'December Special', status: 'Active', assigned_employee_ids: [EMPLOYEE_1] },
  ]));

  const saved = JSON.parse(fake.getSetting() ?? '[]');
  const templateA = saved.find((t: { id: string }) => t.id === TEMPLATE_A);
  const templateB = saved.find((t: { id: string }) => t.id === TEMPLATE_B);
  assert.deepEqual(templateA.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30' },
    { employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null },
  ]);
  assert.deepEqual(templateB.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31' },
  ]);
});

test('JSON st-* templates preserve last month, return saved period on reload, and resume next month', () => {
  const ST_UNI = 'st-1792559167882';
  const ST_DEV = 'st-1797911352801';
  const initial = [
    {
      id: ST_UNI,
      title: 'UNI',
      status: 'Active' as const,
      days: { mon: '0817', tue: '0817', wed: '0817', thu: '0817', fri: '0817', sat: '0812', sun: 'OFF' },
      total_employee: 1,
      assigned_employee_ids: [EMPLOYEE_1],
    },
    {
      id: ST_DEV,
      title: 'Dev',
      status: 'Active' as const,
      days: { mon: '0907', tue: '0907', wed: '0907', thu: '0907', fri: '0907', sat: '0901', sun: 'OFF' },
      total_employee: 0,
      assigned_employee_ids: [],
    },
  ];

  const updated = applyJsonTemplatePeriod(
    initial,
    EMPLOYEE_1,
    ST_DEV,
    { effectiveFrom: '2026-12-01', effectiveTo: '2026-12-31' },
    '2026-12-22',
  );

  // Re-opening Edit on 2026-12-22 shows Dev with 2026-12-01 to 2026-12-31!
  assert.deepEqual(findJsonEmployeePeriod(updated, EMPLOYEE_1, '2026-12-22'), {
    schedule_template_id: ST_DEV,
    effective_from: '2026-12-01',
    effective_to: '2026-12-31',
  });

  // Previous month and next month automatically resolve back to UNI!
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2026-11-30')?.id, ST_UNI);
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2026-12-01')?.id, ST_DEV);
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2026-12-22')?.id, ST_DEV);
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2026-12-31')?.id, ST_DEV);
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2027-01-01')?.id, ST_UNI);
  assert.equal(resolveTemplateForEmployeeDate(updated, EMPLOYEE_1, '2027-01-31')?.id, ST_UNI);

  // assigned_employee_ids reflects today (2026-12-22 -> Dev).
  const uni = updated.find((t) => t.id === ST_UNI)!;
  const dev = updated.find((t) => t.id === ST_DEV)!;
  assert.deepEqual(uni.assigned_employee_ids, []);
  assert.deepEqual(dev.assigned_employee_ids, [EMPLOYEE_1]);
  assert.deepEqual(uni.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30' },
    { employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null },
  ]);
  assert.deepEqual(dev.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31' },
  ]);
});

test('bulk saveSetting applies bounded period to multiple newly added employees on st-* templates', async () => {
  const ST_UNI = 'st-1792559167882';
  const ST_DEV = 'st-1797911352801';
  const EMP_2 = '44444444-4444-4444-8444-444444444444';
  const fake = createFakeScheduleDb([]);
  const service = new ScheduleTemplateService(fake.db);

  // Initial state: both employees are on UNI.
  await fake.tx.system_settings.upsert({
    where: { key: 'schedule_templates' },
    create: {
      key: 'schedule_templates',
      type: 'json',
      value: JSON.stringify([
        { id: ST_UNI, title: 'UNI', status: 'Active', assigned_employee_ids: [EMPLOYEE_1, EMP_2] },
        { id: ST_DEV, title: 'Dev', status: 'Active', assigned_employee_ids: [] },
      ]),
    },
    update: { value: '' },
  });

  // Bulk save moving both employees to Dev for December 2026 only.
  await service.saveSetting('schedule_templates', JSON.stringify([
    { id: ST_UNI, title: 'UNI', status: 'Active', assigned_employee_ids: [] },
    {
      id: ST_DEV,
      title: 'Dev',
      status: 'Active',
      effective_from: '2026-12-01',
      effective_to: '2026-12-31',
      assigned_employee_ids: [EMPLOYEE_1, EMP_2],
    },
  ]));

  const saved = JSON.parse(fake.getSetting() ?? '[]');
  for (const empId of [EMPLOYEE_1, EMP_2]) {
    assert.equal(resolveTemplateForEmployeeDate(saved, empId, '2026-11-30')?.id, ST_UNI);
    assert.equal(resolveTemplateForEmployeeDate(saved, empId, '2026-12-15')?.id, ST_DEV);
    assert.equal(resolveTemplateForEmployeeDate(saved, empId, '2027-01-01')?.id, ST_UNI);
  }
});

test('replacing all periods on a st-* template clears its stale assignment_periods array', () => {
  const ST_UNI = 'st-1792559167882';
  const ST_DEV = 'st-1797911352801';
  const initial = [
    {
      id: ST_DEV,
      title: 'Dev',
      status: 'Active' as const,
      assigned_employee_ids: [EMPLOYEE_1],
      assignment_periods: [
        { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30' },
        { employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31' },
        { employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null },
      ],
    },
    {
      id: ST_UNI,
      title: 'UNI',
      status: 'Active' as const,
      assigned_employee_ids: [],
    },
  ];

  const resetToUni = applyJsonTemplatePeriod(
    initial,
    EMPLOYEE_1,
    ST_UNI,
    { effectiveFrom: '2000-01-01', effectiveTo: null },
    '2026-12-22',
  );
  assert.deepEqual(resetToUni.find((t) => t.id === ST_DEV)?.assignment_periods, []);
  assert.deepEqual(resetToUni.find((t) => t.id === ST_UNI)?.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: null },
  ]);

  const decOnly = applyJsonTemplatePeriod(
    resetToUni,
    EMPLOYEE_1,
    ST_DEV,
    { effectiveFrom: '2026-12-01', effectiveTo: '2026-12-31' },
    '2026-12-22',
  );
  assert.deepEqual(decOnly.find((t) => t.id === ST_DEV)?.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2026-12-01', effective_to: '2026-12-31' },
  ]);
  assert.deepEqual(decOnly.find((t) => t.id === ST_UNI)?.assignment_periods, [
    { employee_id: EMPLOYEE_1, effective_from: '2000-01-01', effective_to: '2026-11-30' },
    { employee_id: EMPLOYEE_1, effective_from: '2027-01-01', effective_to: null },
  ]);
});
