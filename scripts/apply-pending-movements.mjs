#!/usr/bin/env node
/**
 * Apply change statuses that are still waiting for their effective date.
 *
 * Change statuses now apply as soon as they are recorded, so the employee record always mirrors
 * the latest one. Rows created before that rule are still marked `pending`; this script applies
 * them through the same service path (expectations, revisions, overlap checks and audit), with the
 * effective-date gate skipped.
 *
 * Usage (from the repository root):
 *   node scripts/apply-pending-movements.mjs            # dry run, lists what would be applied
 *   node scripts/apply-pending-movements.mjs --apply    # applies them
 */
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: [resolve(root, 'backend', '.env'), resolve(root, '.env')], quiet: true });
process.env.DATABASE_URL ||= (() => {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL_MODE } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME) return '';
  const auth = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD ?? '')}`;
  const ssl = DB_SSL_MODE === 'disable' ? '' : '?sslmode=require';
  return `postgresql://${auth}@${DB_HOST}:${DB_PORT || 5432}/${DB_NAME}${ssl}`;
})();

const { prisma } = await import('../backend/config/database.ts');
const { movementMutationService } = await import('../backend/modules/employee-relations/services/movement-mutation.service.ts');

const apply = process.argv.includes('--apply');
const pending = await prisma.employee_movements.findMany({
  where: { deleted_at: null, application_status: 'pending' },
  orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }],
  select: {
    id: true, employee_id: true, title: true, effective_date: true,
    new_values: true, employees: { select: { employee_code: true, first_name: true, last_name: true } },
  },
});

if (!pending.length) {
  console.log('No pending change statuses.');
  await prisma.$disconnect();
  process.exit(0);
}

console.log(`${pending.length} pending change status(es):`);
for (const row of pending) {
  const emp = row.employees ?? {};
  const name = `${emp.first_name ?? ''} ${emp.last_name ?? ''}`.trim();
  const date = row.effective_date.toISOString().slice(0, 10);
  const fields = Object.keys(row.new_values ?? {})
    .filter((key) => !['join_date', 'start_date'].includes(key)).slice(0, 4).join(', ');
  console.log(`  ${emp.employee_code ?? '—'}  ${name}  "${row.title}"  effective ${date}  (${fields || 'no changes'})`);
}

if (!apply) {
  console.log('\nDry run. Re-run with --apply to apply them now.');
  await prisma.$disconnect();
  process.exit(0);
}

let applied = 0;
for (const row of pending) {
  const handled = await movementMutationService.applyScheduled(row.id, new Date(), { force: true });
  if (handled) applied++;
  // A movement that fails its checks is marked "blocked" by the service, exactly as it would be
  // when applied on its own date; it is never silently skipped.
  const after = await prisma.employee_movements.findUnique({ where: { id: row.id }, select: { application_status: true, application_error: true } });
  console.log(`  ${row.employees?.employee_code ?? '—'}  ${row.title}: ${after?.application_status}${after?.application_error ? ` — ${after.application_error}` : ''}`);
}
console.log(`\nDone. ${applied} of ${pending.length} applied.`);
await prisma.$disconnect();
