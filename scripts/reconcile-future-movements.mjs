#!/usr/bin/env node
/** Restore employee details changed by statuses applied before their effective date. */
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: [resolve(root, 'backend', '.env'), resolve(root, '.env')], quiet: true });
process.env.DATABASE_URL ||= (() => {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL_MODE } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME) return '';
  const auth = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD ?? '')}`;
  return `postgresql://${auth}@${DB_HOST}:${DB_PORT || 5432}/${DB_NAME}${DB_SSL_MODE === 'disable' ? '' : '?sslmode=require'}`;
})();

const { prisma } = await import('../backend/config/database.ts');
const { getCambodiaDateStr } = await import('../backend/utils/time.ts');
const { parseMovementPatch, sameFieldValue } = await import('../backend/modules/employee-relations/policies/movement-patch-policy.ts');
const apply = process.argv.includes('--apply');
const today = getCambodiaDateStr();
const rows = await prisma.employee_movements.findMany({
  where: { deleted_at: null, application_status: 'applied', effective_date: { gt: new Date(`${today}T00:00:00Z`) } },
  orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  select: { id: true, employee_id: true, title: true, effective_date: true, employee_delta: true },
});

let repaired = 0;
for (const row of rows) {
  const delta = row.employee_delta && typeof row.employee_delta === 'object' && !Array.isArray(row.employee_delta)
    ? row.employee_delta : {};
  const fields = Object.entries(delta).filter(([, value]) => value && typeof value === 'object' && 'before' in value && 'after' in value);
  const label = `${row.employee_id} ${row.title} (${row.effective_date.toISOString().slice(0, 10)})`;
  if (!fields.length) { console.log(`SKIP ${label}: no reversible delta`); continue; }
  const restore = Object.fromEntries(fields.map(([key, value]) => [key, value.before]));
  const reconcile = async tx => {
    await tx.$queryRaw`SELECT id FROM public.employees WHERE id = ${row.employee_id}::uuid FOR UPDATE`;
    const movement = await tx.employee_movements.findUnique({ where: { id: row.id } });
    const employee = await tx.employees.findUnique({ where: { id: row.employee_id } });
    if (!employee || movement?.application_status !== 'applied' || movement.deleted_at) return false;
    if (fields.some(([key, value]) => !sameFieldValue(key, employee[key], value.after))) return false;
    await tx.employees.update({ where: { id: row.employee_id }, data: parseMovementPatch(restore) });
    await tx.employee_movements.update({ where: { id: row.id }, data: {
      application_status: 'pending', applied_at: null, application_error: null, updated_at: new Date(),
    } });
    return true;
  };
  if (!apply) {
    const employee = await prisma.employees.findUnique({ where: { id: row.employee_id } });
    console.log(`${employee && fields.every(([key, value]) => sameFieldValue(key, employee[key], value.after)) ? 'READY' : 'SKIP'} ${label}: ${fields.map(([key]) => key).join(', ')}`);
  } else if (await prisma.$transaction(reconcile)) {
    repaired++;
    console.log(`RESTORED ${label}`);
  } else console.log(`SKIP ${label}: employee values changed; review manually`);
}
console.log(`${apply ? 'Restored' : 'Inspected'} ${apply ? repaired : rows.length} future movement(s).${apply ? '' : ' Run with --apply to reconcile matching rows.'}`);
await prisma.$disconnect();
