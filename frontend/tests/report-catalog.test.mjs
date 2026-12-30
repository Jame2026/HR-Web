import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { createServer } from 'vite';

test('the report catalog keeps every report, gates it and links only ready ones', async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = await createServer({
    root, configFile: false,
    resolve: { alias: { '@': `${root}src` } },
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    // Vite picks the router's CommonJS build, which it cannot evaluate; transform the ESM build instead.
    ssr: { noExternal: ['react-router', 'react-router-dom'], resolve: { conditions: ['module-sync', 'module', 'node'] } },
  });
  t.after(() => server.close());
  const catalog = await server.ssrLoadModule('/src/features/dashboard-analytics-reports/reports/reportCatalog.ts');
  const all = () => true;
  const keys = groups => Object.fromEntries(groups.map(group => [group.name, group.reports.filter(r => r.ready).map(r => r.key)]));

  assert.deepEqual(keys(catalog.visibleGroups(all)), {
    'Core HR': ['headcount'],
    Attendance: ['attendance', 'attendance-summary', 'shifts', 'daily-logs'],
    Leave: ['leave'],
    'Payroll & Finance': ['payroll', 'expenses'],
    'Recruitment & Onboarding': ['hire', 'onboarding', 'onboarding-tasks'],
    Operations: ['meeting-rooms'],
  });
  assert.deepEqual(catalog.visibleGroups(all, 'attendance').map(group => group.name), ['Attendance']);

  const reportsOnly = module => module === 'reports';
  assert.equal(catalog.visibleGroups(reportsOnly).some(group => group.name === 'Payroll & Finance'), false);
  assert.equal(catalog.openableReport('payroll', reportsOnly), undefined);
  assert.equal(catalog.openableReport('payroll', all).key, 'payroll');
  assert.equal(catalog.openableReport('turnover', all), undefined);
  assert.deepEqual(catalog.visibleGroups(() => false), []);

  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { MemoryRouter } = await server.ssrLoadModule('react-router-dom');
  const { ReportCards } = await server.ssrLoadModule('/src/features/dashboard-analytics-reports/reports/components/ReportCards.tsx');
  const html = renderToStaticMarkup(createElement(MemoryRouter, null,
    createElement(ReportCards, { groups: catalog.visibleGroups(all) })));
  const links = [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]).sort();
  assert.deepEqual(links, catalog.REPORTS.filter(r => r.ready).map(r => `/reports?module=${r.key}`).sort());
  assert.equal(html.match(/aria-disabled="true"/g).length, catalog.REPORTS.filter(r => !r.ready).length);
});
