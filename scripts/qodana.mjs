#!/usr/bin/env node
/**
 * Run JetBrains Qodana locally against the repo via Docker.
 *
 * Usage:
 *   npm run qodana              # full analysis (JS/TS linter)
 *   npm run qodana -- --stop-on-error   # forward extra flags to docker run
 *
 * Results land in qodana-report/ and qodana.sarif.all.json (both gitignored).
 * The JS/TS linter image matches qodana.yaml's `linter` entry so local runs
 * mirror the .github/workflows/qodana_code_quality.yml CI job.
 */
import { spawn } from 'node:child_process';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve the repo root from this script's location (scripts/qodana.mjs),
// so it works regardless of where it's invoked from.
const scriptDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptDir, '..').split(sep).join('/');

// The repo is a TypeScript/JavaScript monorepo — use the JS linter, not the
// JVM image the generated qodana.yaml ships with.
const image = process.env.QODANA_IMAGE || 'jetbrains/qodana-js:2026.2';

// Forward any extra CLI flags after `--` to `docker run`.
const passThrough = process.argv.slice(2);

const args = [
  'run',
  '--rm',
  '-v', `${projectRoot}:/project`,
  '-v', `${projectRoot}/.qodana/:/.qodana`,
  '-v', `${projectRoot}/qodana-report/:/data/report`,
  image,
  ...passThrough,
];

console.log(`[qodana] docker run --rm … ${image}`);
console.log(`[qodana] project root: ${projectRoot}`);
console.log('[qodana] first run pulls the image (~1GB); results → qodana-report/\n');

// Spawn docker directly (no shell): a shell re-quotes arguments, which breaks
// when the project path contains spaces (e.g. "Working Project").
const child = spawn('docker', args, { stdio: 'inherit' });

child.on('error', (err) => {
  if (err.code === 'ENOENT') {
    console.error('Docker not found on PATH. Install Docker Desktop: https://docs.docker.com/desktop/');
  } else {
    console.error(err);
  }
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
