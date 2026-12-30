import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath, URL } from 'node:url';
import { createServer } from 'vite';

test('exports keep every row, real number and date cells, Khmer text and no formulas', async t => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const server = await createServer({
    root, configFile: false,
    // The app maps `xlsx` to its own writer, as vite.config.ts does.
    resolve: { alias: { '@': `${root}src`, xlsx: `${root}src/lib/xlsx.ts` } },
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  const { buildSheet, printHtml } = await server.ssrLoadModule('/src/features/dashboard-analytics-reports/reports/layout/exportReport.ts');
  const { generateXlsxBuffer } = await server.ssrLoadModule('/src/lib/xlsx-write.ts');

  const rows = Array.from({ length: 30 }, (_, index) => [{ date: '2025-09-01' }, index === 0 ? '=1+1 សុខ ដារា' : `Name ${index}`, 7.5]);
  const sheet = buildSheet(['Date', 'Employee', 'Hours'], rows);
  assert.equal(sheet.data.length, 31);
  // The writer stores entries uncompressed, so the sheet XML can be read directly.
  const file = new TextDecoder().decode(generateXlsxBuffer({ SheetNames: ['R'], Sheets: { R: sheet } }));
  assert.match(file, /<c r="A2" s="4" t="n"><v>45901<\/v>/);
  assert.match(file, /<c r="B2" t="inlineStr"><is><t>=1\+1 សុខ ដារា<\/t>/);
  assert.match(file, /<c r="C31" t="n"><v>7.5<\/v>/);
  assert.match(file, /<autoFilter ref="A1:C31"\/>/);
  assert.doesNotMatch(file, /<f>/);

  const html = printHtml({ fileName: 'x-2025-09-01', title: 'T', company: '<b>Co</b>', printedBy: 'P', printedOn: '2025-09-01', filters: ['F'], labels: ['a', 'b', 'c'], rows });
  assert.equal(html.match(/<tr>/g).length, 31);
  assert.match(html, /size: A4 portrait/);
  assert.match(html, /សុខ ដារា/);
  assert.match(html, /&lt;b&gt;Co&lt;\/b&gt;/);
  assert.match(printHtml({ fileName: 'x', title: 'T', company: 'c', printedBy: 'p', printedOn: 'd', filters: [], labels: Array(7).fill('h'), rows: [] }), /A4 landscape/);
});
