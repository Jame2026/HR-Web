#!/usr/bin/env node
/**
 * Carry an employee rate-item rename over to the employees that still store the old name.
 *
 * When a rate item is renamed in Employee → Settings → Rate Items, existing employee rows keep
 * the old name in `employees.rate_items`. The UI now renders only setup items, so the stored
 * amount would be ignored. This script renames the stored entry, keeping its amount and remark.
 *
 * Usage (from the repository root):
 *   node scripts/rename-rate-item-in-employees.mjs --from "13th month salary" --to "5th month salary"
 *   node scripts/rename-rate-item-in-employees.mjs --from "..." --to "..." --apply
 */
import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: [resolve(root, 'backend', '.env'), resolve(root, '.env')], quiet: true });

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

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const from = flag('--from');
const to = flag('--to');
const apply = args.includes('--apply');
if (!from || !to) {
  console.error('Usage: node scripts/rename-rate-item-in-employees.mjs --from "<old name>" --to "<new name>" [--apply]');
  process.exit(1);
}

const key = (value) => String(value ?? '').trim().toLowerCase();
const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });

const rows = await prisma.employees.findMany({
  where: { deleted_at: null },
  select: { id: true, employee_code: true, first_name: true, last_name: true, rate_items: true },
});

const planned = [];
for (const row of rows) {
  const items = Array.isArray(row.rate_items) ? row.rate_items : [];
  const index = items.findIndex((item) => key(item?.name) === key(from));
  if (index < 0) continue;
  // Never create a duplicate inside the same employee.
  const alreadyRenamed = items.some((item) => key(item?.name) === key(to));
  planned.push({ row, index, alreadyRenamed, amount: items[index]?.amount });
}

console.log(`${planned.length} employee(s) still store "${from}".`);
for (const item of planned) {
  const name = `${item.row.first_name ?? ''} ${item.row.last_name ?? ''}`.trim();
  console.log(`  ${item.row.employee_code ?? '—'}  ${name}  amount ${item.item?.amount ?? item.amount}${item.alreadyRenamed ? '  [skipped: already has the new name]' : ''}`);
}

if (!apply) {
  console.log('\nDry run. Re-run with --apply to rewrite these rows.');
  await prisma.$disconnect();
  process.exit(0);
}

let renamed = 0;
for (const item of planned) {
  if (item.alreadyRenamed) continue;
  const items = [...(item.row.rate_items ?? [])];
  items[item.index] = { ...items[item.index], name: to };
  await prisma.employees.update({ where: { id: item.row.id }, data: { rate_items: items } });
  renamed++;
}
console.log(`\nDone. Renamed ${renamed} employee row(s).`);
await prisma.$disconnect();
