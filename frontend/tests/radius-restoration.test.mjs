import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const frontendRoot = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, frontendRoot), 'utf8');

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx|css)$/.test(entry.name) ? [path] : [];
  });
}

test('the global employee radius override and its scoping markers are removed', () => {
  assert.equal(existsSync(new URL('src/styles/employee-radius.css', frontendRoot)), false);
  assert.doesNotMatch(read('src/index.css'), /employee-radius/);
  for (const path of [
    'src/components/layout/AppLayout.tsx',
    'src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx',
    'src/features/employees-hr/employees/components/overview/movements/EditMovementInfoModal.tsx',
  ]) {
    assert.doesNotMatch(read(path), /data-employee-ui/);
  }
});

test('self-service no longer carries the conversation-wide explicit 12px radius', () => {
  const root = fileURLToPath(new URL('src/features/self-service', frontendRoot)).replaceAll('\\', '/');
  const matches = sourceFiles(root).filter(path => /rounded-\[12px\]|data-self-service-seam/.test(readFileSync(path, 'utf8')));
  assert.deepEqual(matches, []);
});

test('sidebar radii are restored while the hover-width stabilization remains', () => {
  const css = read('src/styles/sidebar-navigation.css');
  const navItem = read('src/components/layout/sidebar/NavItem.tsx');
  assert.match(css, /workspace-sidebar[\s\S]*?border-radius:\s*0;/);
  assert.match(css, /sidebar-nav-item[\s\S]*?border-radius:\s*9px;/);
  assert.match(css, /sidebar-account-avatar[^\n]*border-radius:\s*50%;/);
  assert.match(css, /sidebar-footer-badge[^\n]*border-radius:\s*50%;/);
  assert.doesNotMatch(css, /border-radius:\s*12px/);
  assert.match(css, /overflow:\s*hidden;/);
  assert.match(css, /workspace-sidebar\[data-expanded="false"\][^\n]*width:\s*72px/);
  assert.match(navItem, /sidebar-flyout[^\n]*rounded-xl/);
  assert.match(navItem, /sidebar-flyout-link[^\n]*rounded-lg/);
  assert.doesNotMatch(navItem, /rounded-\[12px\]/);
});
