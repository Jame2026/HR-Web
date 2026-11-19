#!/usr/bin/env node
/**
 * Reconstruct missing "Join" history rows in employee_movements.
 *
 * Join records created before joining history was captured were stored with an empty
 * new_values, so the employee movement view shows no details. This script creates the
 * missing Join row for every employee that does not have one.
 *
 * Snapshot source, in order of fidelity:
 *   1. The earliest existing movement's previous_values — a real snapshot of the employee
 *      taken just before that change.
 *   2. The employee row as it is today (the only data left; recorded as reconstructed).
 *
 * Rows are history-only: application_status and employee_delta stay null, so nothing is
 * applied to the employee and no movement is ever reversed from them.
 *
 * Usage (from the repository root):
 *   node scripts/backfill-join-movements.mjs            # dry run, prints the plan
 *   node scripts/backfill-join-movements.mjs --apply    # writes the rows
 */
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: [resolve(root, 'backend', '.env'), resolve(root, '.env')] });

const dbUrl = process.env.DATABASE_URL || (() => {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL_MODE } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME) return '';
  const auth = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD ?? '')}`;
  const ssl = DB_SSL_MODE === 'disable' ? '' : '?sslmode=require';
  return `postgresql://${auth}@${DB_HOST}:${DB_PORT || 5432}/${DB_NAME}${ssl}`;
})();
if (!dbUrl) {
  console.error('No database configuration found (DATABASE_URL or DB_HOST/DB_USER/DB_NAME).');
  process.exit(1);
}

const apply = process.argv.includes('--apply');
const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

const MOVEMENT_FIELDS = [
  'status', 'branch_id', 'bu_full_name', 'site', 'default_work_location_id', 'division', 'department',
  'position', 'role', 'employment_type', 'employee_level', 'reports_to', 'line_manager',
  'head_of_department', 'head_of_department_id', 'contract_type', 'contract_effective_date',
  'contract_end_date', 'contract_remark', 'basic_salary', 'contract_rate', 'contract_rate_currency',
  'contract_rate_frequency', 'contract_rate_after', 'contract_rate_after_currency',
  'contract_rate_after_frequency', 'payroll_structure', 'rate_items', 'annual_leave_days',
];

const day = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : null);

/** Keep only known snapshot fields; drop null/empty so the card shows a dash instead of "null". */
function cleanSnapshot(source) {
  const out = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return out;
  for (const key of MOVEMENT_FIELDS) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    out[key] = value instanceof Date ? day(value) : value;
  }
  return out;
}

const isEmpty = (value) => !value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length === 0;

async function main() {
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null },
    select: { id: true, first_name: true, last_name: true, employee_code: true, join_date: true, branch_id: true, ...Object.fromEntries(MOVEMENT_FIELDS.map((key) => [key, true])) },
    orderBy: [{ join_date: 'asc' }, { created_at: 'asc' }],
  });

  const joins = await prisma.employee_movements.findMany({
    where: { deleted_at: null, title: { equals: 'Join', mode: 'insensitive' } },
    select: { employee_id: true, id: true, new_values: true },
  });
  const joinByEmployee = new Map();
  for (const row of joins) {
    const existing = joinByEmployee.get(row.employee_id);
    // Prefer a Join that actually carries a snapshot.
    if (!existing || (isEmpty(existing.new_values) && !isEmpty(row.new_values))) joinByEmployee.set(row.employee_id, row);
  }

  const movements = await prisma.employee_movements.findMany({
    where: { deleted_at: null },
    select: { id: true, employee_id: true, title: true, effective_date: true, created_at: true, previous_values: true, new_values: true },
    orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
  });
  const earliestByEmployee = new Map();
  for (const row of movements) {
    if (row.title?.trim().toLowerCase() === 'join') continue;
    if (!earliestByEmployee.has(row.employee_id)) earliestByEmployee.set(row.employee_id, row);
  }

  const plan = { create: [], fill: [], skip: [] };

  for (const employee of employees) {
    const joinDate = day(employee.join_date);
    if (!joinDate) { plan.skip.push({ employee, reason: 'no joining date' }); continue; }

    const earliest = earliestByEmployee.get(employee.id);
    const historical = cleanSnapshot(earliest?.previous_values);
    const fromHistory = Object.keys(historical).length > 0;
    const current = cleanSnapshot(employee);
    const snapshot = { join_date: joinDate, ...(fromHistory ? historical : current) };

    const existing = joinByEmployee.get(employee.id);
    if (existing) {
      // Older Join rows were saved from a partial snapshot: they can be non-empty yet still lack
      // join_date or most fields. Fill in whatever is missing instead of skipping them.
      const stored = (existing.new_values && typeof existing.new_values === 'object' && !Array.isArray(existing.new_values)) ? existing.new_values : {};
      const merged = { ...snapshot, ...stored, join_date: stored.join_date || joinDate };
      const missing = Object.keys(merged).filter((key) => !(key in stored));
      if (missing.length) {
        plan.fill.push({ employee, joinDate, rowId: existing.id, snapshot: merged, fromHistory, missing });
      } else {
        plan.skip.push({ employee, reason: 'Join record already has details' });
      }
      continue;
    }
    plan.create.push({ employee, joinDate, snapshot, fromHistory });
  }

  const describe = (item) => {
    const emp = item.employee;
    const name = `${emp.first_name ?? ''} ${emp.last_name ?? ''}`.trim() || emp.id;
    const keys = Object.keys(item.snapshot).filter((key) => key !== 'join_date').length;
    const source = item.fromHistory ? 'earliest movement snapshot' : 'current employee row';
    return `  ${emp.employee_code ?? '—'}  ${name}  join ${item.joinDate}  ${keys} field(s) from ${source}`;
  };

  console.log(`Employees without details: create ${plan.create.length}, fill ${plan.fill.length}, skip ${plan.skip.length}`);
  if (plan.create.length) console.log('\nCreate Join record:');
  for (const item of plan.create) console.log(describe(item));
  if (plan.fill.length) console.log('\nComplete existing Join record:');
  for (const item of plan.fill) console.log(`${describe(item)}  [adds ${item.missing?.length ?? 0} missing field(s)]`);
  const skipped = plan.skip.filter((item) => item.reason !== 'Join record already has details');
  if (skipped.length) {
    console.log('\nSkipped:');
    for (const item of skipped) console.log(`  ${item.employee.employee_code ?? '—'}  ${item.reason}`);
  }
  const alreadyDone = plan.skip.length - skipped.length;
  if (alreadyDone) console.log(`\n${alreadyDone} employee(s) already have Join details.`);

  if (!apply) {
    console.log('\nDry run. Re-run with --apply to write these rows.');
    return;
  }

  let created = 0, filled = 0;
  for (const item of plan.create) {
    await prisma.employee_movements.create({ data: {
      employee_id: item.employee.id,
      movement_type: 'change_contract',
      title: 'Join',
      effective_date: new Date(`${item.joinDate}T00:00:00Z`),
      previous_values: {},
      new_values: item.snapshot,
      branch_id: item.employee.branch_id ?? null,
      created_at: new Date(`${item.joinDate}T00:00:00Z`),
      updated_at: new Date(),
      application_status: null,
      employee_delta: null,
      created_by_name: 'Join history backfill',
    } });
    created++;
  }
  for (const item of plan.fill) {
    await prisma.employee_movements.update({ where: { id: item.rowId }, data: { new_values: item.snapshot, updated_at: new Date() } });
    filled++;
  }
  console.log(`\nDone. Created ${created} Join record(s), filled ${filled} empty one(s).`);
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
