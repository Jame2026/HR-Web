#!/usr/bin/env node
// Local development helper. Secrets belong in ignored env files, never here.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let branch = '';
try {
  branch = execFileSync('git', ['branch', '--show-current'], {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
} catch {
  // Detached checkouts and archives can use environment variables directly.
}

if (branch !== 'local-testing') {
  console.info('[Branch Env] Using existing local environment files or exported variables.');
  process.exit(0);
}

const sources = [
  [path.join(rootDir, '.env.docker.local-testing'), path.join(rootDir, '.env.docker.local')],
  [path.join(rootDir, 'backend', '.env.docker.local-testing'), path.join(rootDir, 'backend', '.env.docker.local')],
];
const missing = sources.filter(([source]) => !fs.existsSync(source)).map(([source]) => path.relative(rootDir, source));
if (missing.length) {
  console.error(`[Branch Env] Missing local-testing environment files: ${missing.join(', ')}`);
  process.exit(1);
}

for (const [source, destination] of sources) {
  fs.copyFileSync(source, destination);
  fs.chmodSync(destination, 0o600);
}
console.info('[Branch Env] Loaded ignored local-testing environment files.');
