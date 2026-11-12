import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const run = (action) => execFileSync(process.execPath, [path.join(root, 'node_modules/tsx/dist/cli.mjs'), 'scripts/mission-browser-fixture.ts', action], {
  cwd: path.join(root, 'backend'), stdio: 'inherit',
});
export default async function setup() {
  run('setup');
  return () => run('cleanup');
}
