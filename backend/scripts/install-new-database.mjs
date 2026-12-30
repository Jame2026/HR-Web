/**
 * Builds a NEW, empty database from prisma/baseline instead of replaying old migrations.
 *   INSTALL_DATABASE_URL=postgresql://... npm run install:new-database
 * The target is named explicitly so this can never fall back to the app's configured database.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

/** Newest migration already contained in schema.sql. Later ones are run by `migrate deploy`. */
const BASELINE_MIGRATION = '20261222164000_allow_roles_in_audit_logs';

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baseline = path.join(backend, 'prisma', 'baseline');
const migrations = path.join(backend, 'prisma', 'migrations');
const url = process.env.INSTALL_DATABASE_URL;
if (!url) throw new Error('Set INSTALL_DATABASE_URL to the new, empty database.');

const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
const prisma = (...args) => execFileSync(process.execPath, [prismaCli, ...args], {
  cwd: backend, stdio: 'inherit', env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
});

/** pg_dump output needs psql-only lines removed and tolerance for the existing public schema. */
function loadableSchema() {
  return fs.readFileSync(path.join(baseline, 'schema.sql'), 'utf8')
    .replace(/^\\(un)?restrict.*$/gm, '')
    .replace(/^CREATE SCHEMA (auth|public);/gm, 'CREATE SCHEMA IF NOT EXISTS $1;');
}

const db = new PrismaClient({ datasourceUrl: url });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'install-'));
try {
  const [{ tables, name }] = await db.$queryRaw`
    select current_database() as name, count(*)::int as tables
    from information_schema.tables where table_schema in ('public', 'auth')`;
  if (tables) throw new Error(`Database "${name}" is not empty (${tables} tables). Nothing was changed.`);
  console.log(`Installing into empty database "${name}"`);

  const schemaFile = path.join(temp, 'schema.sql');
  fs.writeFileSync(schemaFile, loadableSchema());
  prisma('db', 'execute', '--url', url, '--file', path.join(baseline, 'prerequisites.sql'));
  prisma('db', 'execute', '--url', url, '--file', schemaFile);

  // Record the migrations the baseline already contains. The first call creates Prisma's history table.
  const [first, ...rest] = fs.readdirSync(migrations, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name <= BASELINE_MIGRATION)
    .map((entry) => entry.name)
    .sort();
  prisma('migrate', 'resolve', '--applied', first);
  await db.$transaction(rest.map((migration) => {
    const checksum = crypto.createHash('sha256').update(fs.readFileSync(path.join(migrations, migration, 'migration.sql'))).digest('hex');
    return db.$executeRaw`insert into public._prisma_migrations (id, checksum, migration_name, started_at, finished_at, applied_steps_count)
      values (${crypto.randomUUID()}, ${checksum}, ${migration}, now(), now(), 0)`;
  }));

  prisma('migrate', 'deploy');
  console.log('Install complete. Next: npm run create:first-admin');
} finally {
  await db.$disconnect();
  fs.rmSync(temp, { recursive: true, force: true });
}
