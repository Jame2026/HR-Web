import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const script = fileURLToPath(new URL('./docker-npm-ci.sh', import.meta.url));

function install(failures, args = []) {
  const directory = mkdtempSync(path.join(tmpdir(), 'hrm-npm-retry-'));
  try {
    writeFileSync(path.join(directory, 'npm'), `#!/bin/sh
count=0
if [ -f "$RETRY_TEST_DIR/count" ]; then count=$(cat "$RETRY_TEST_DIR/count"); fi
count=$((count + 1))
printf '%s' "$count" > "$RETRY_TEST_DIR/count"
printf '%s\\n' "$@" > "$RETRY_TEST_DIR/args"
if [ "$count" -le "$RETRY_TEST_FAILURES" ]; then
  echo 'npm error code ECONNRESET' >&2
  exit 42
fi
`, { mode: 0o755 });
    writeFileSync(path.join(directory, 'sleep'), `#!/bin/sh
printf '%s\\n' "$1" >> "$RETRY_TEST_DIR/delays"
`, { mode: 0o755 });
    const result = spawnSync('sh', [script, ...args], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${directory}${path.delimiter}${process.env.PATH}`, RETRY_TEST_DIR: directory, RETRY_TEST_FAILURES: String(failures) },
      timeout: 5000,
    });
    assert.ifError(result.error);
    const read = name => {
      try { return readFileSync(path.join(directory, name), 'utf8'); }
      catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
    };
    return { ...result, attempts: Number(read('count')), args: read('args').trim().split('\n'), delays: read('delays').trim() };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('successful installs run once and preserve all npm ci arguments', () => {
  const flags = ['--include=optional', '--ignore-scripts', '--workspace=backend', '--omit=dev', '--legacy-peer-deps', '--cache=/tmp/path with spaces'];
  const result = install(0, flags);
  assert.equal(result.status, 0);
  assert.equal(result.attempts, 1);
  assert.equal(result.delays, '');
  assert.deepEqual(result.args, ['ci', ...flags]);
});

test('a connection reset retries the full install and recovers', () => {
  const result = install(1);
  assert.equal(result.status, 0);
  assert.equal(result.attempts, 2);
  assert.equal(result.delays, '5');
  assert.match(result.stderr, /ECONNRESET/);
});

test('the third attempt can recover after two interrupted installs', () => {
  const result = install(2);
  assert.equal(result.status, 0);
  assert.equal(result.attempts, 3);
  assert.equal(result.delays, '5\n10');
});

test('persistent install failures stop after three attempts with the npm exit code', () => {
  const result = install(5);
  assert.equal(result.status, 42);
  assert.equal(result.attempts, 3);
  assert.equal(result.delays, '5\n10');
  assert.match(result.stderr, /failed after 3 attempts/);
});
