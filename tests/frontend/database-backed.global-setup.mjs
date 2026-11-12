import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const server = path.join(root, 'backend');
const tsxCli = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');

export default async function globalSetup() {
  execFileSync(process.execPath, [tsxCli, 'scripts/browser-e2e-fixture.ts', 'setup'], {
    cwd: server,
    stdio: 'inherit',
  });

  return async () => {
    execFileSync(process.execPath, [tsxCli, 'scripts/browser-e2e-fixture.ts', 'cleanup'], {
      cwd: server,
      stdio: 'inherit',
    });
  };
}
