import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { createServer } from 'vite';

test('Core HR, admin and analytics have independent destinations and matching permissions', async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = await createServer({
    root, configFile: false,
    resolve: { alias: { '@': `${root}src` } },
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const { desktopSections, activePath } = await server.ssrLoadModule('/src/components/layout/sidebar/desktopNavigation.ts');
  const { pathToModule } = await server.ssrLoadModule('/src/components/layout/topbar/constants.ts');
  const sections = desktopSections({ can: () => true });
  const items = sections.flatMap(section => section.items);
  const core = sections.find(section => section.label === 'Core HR');
  assert.equal(core.items.find(item => item.label === 'Dashboard').path, '/core-hr/dashboard');
  assert.equal(items.find(item => item.label === 'Admin Dashboard').path, '/dashboard');
  assert.equal(items.find(item => item.label === 'Analytics').path, '/analytics');
  for (const pathname of ['/dashboard', '/core-hr/dashboard', '/analytics']) {
    assert.equal(activePath(sections, { pathname, search: '' }), pathname);
    assert.equal(pathToModule(pathname), pathname === '/dashboard' ? 'dashboard' : 'analytics');
  }
  const restricted = desktopSections({ can: module => module !== 'analytics' });
  assert.equal(activePath(restricted, { pathname: '/core-hr/dashboard', search: '' }), '');
});
