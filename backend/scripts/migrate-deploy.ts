/**
 * Applies pending migrations to the same database the backend connects to.
 * Unlike `prisma migrate dev`, `migrate deploy` never offers to reset the database.
 *   npm run prisma:status   (read-only)
 *   npm run prisma:deploy
 */
import { spawnSync } from 'node:child_process';
import '../config/env.js';

const command = process.argv[2] === 'status' ? 'status' : 'deploy';
// The Prisma CLI needs DIRECT_URL, which the backend does not require.
process.env.DIRECT_URL ||= process.env.DATABASE_URL;

const target = new URL(process.env.DIRECT_URL!);
console.log(`prisma migrate ${command} -> ${target.host}${target.pathname}`);
// `status` exits 1 while migrations are pending, so pass the code through without a stack trace.
// The command is one of two fixed strings; a shell is needed to run npx on Windows.
process.exitCode = spawnSync(`npx prisma migrate ${command}`, { stdio: 'inherit', shell: true }).status ?? 1;
