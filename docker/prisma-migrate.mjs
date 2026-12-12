import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

function databaseUrlFromParts() {
  const host = process.env.DB_HOST?.trim();
  if (!host) return undefined;

  const port = Number(process.env.DB_PORT || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
  }

  const user = encodeURIComponent(process.env.DB_USER || 'postgres');
  const password = encodeURIComponent(process.env.DB_PASSWORD || '');
  const database = encodeURIComponent(process.env.DB_NAME || 'postgres');
  const sslMode = process.env.DB_SSL_MODE?.trim();
  const query = sslMode ? `?sslmode=${encodeURIComponent(sslMode)}` : '';

  return `postgresql://${user}:${password}@${host}:${port}/${database}${query}`;
}

const databaseUrl = databaseUrlFromParts() || process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  console.error('[migrate] Missing required database configuration: set DB_HOST or DATABASE_URL');
  process.exit(1);
}

const directUrl = process.env.DIRECT_URL?.trim() || databaseUrl;
const schemaPath = process.env.PRISMA_SCHEMA_PATH || join(import.meta.dirname, 'backend', 'prisma', 'schema.prisma');
const prismaCli = join(import.meta.dirname, 'node_modules', 'prisma', 'build', 'index.js');

if (!existsSync(schemaPath)) {
  console.error(`[migrate] Prisma schema not found: ${schemaPath}`);
  process.exit(1);
}

if (!existsSync(prismaCli)) {
  console.error(`[migrate] Prisma CLI not found: ${prismaCli}`);
  process.exit(1);
}

const maxAttempts = Math.max(1, Number(process.env.MIGRATE_MAX_ATTEMPTS || 10));
const retryDelayMs = Math.max(500, Number(process.env.MIGRATE_RETRY_DELAY_MS || 3000));

const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  DIRECT_URL: directUrl,
  CHECKPOINT_DISABLE: '1',
  PRISMA_HIDE_UPDATE_MESSAGE: '1',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  console.log(`[migrate] Running prisma migrate deploy (attempt ${attempt}/${maxAttempts})...`);
  const result = spawnSync(
    process.execPath,
    [prismaCli, 'migrate', 'deploy', '--schema', schemaPath],
    { env, encoding: 'utf8' },
  );

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.status === 0) {
    console.log('[migrate] Database schema is up to date.');
    process.exit(0);
  }

  const combined = `${result.stdout || ''}\n${result.stderr || ''}`;
  const isConnectionError = /\bP1001\b|\bP1002\b|Can't reach database server|ECONNREFUSED|ETIMEDOUT/i.test(combined);

  if (!isConnectionError || attempt === maxAttempts) {
    console.error(`[migrate] Prisma migrate deploy failed with exit code ${result.status ?? 1}.`);
    process.exit(result.status ?? 1);
  }

  console.warn(`[migrate] Database not ready yet; retrying in ${retryDelayMs}ms...`);
  await sleep(retryDelayMs);
}
