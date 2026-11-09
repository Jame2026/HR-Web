import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { openApiDocument } from '../../docs/openapi.js';

test('every recruitment route is documented and authenticated in OpenAPI', () => {
  const paths = openApiDocument.paths as Record<string, Record<string, { security?: unknown }>>;
  const missing: string[] = [];
  const routes = new Map([
    ['candidate.routes.ts', ''],
    ['recruitment-job.routes.ts', ''],
    ['hiring-request.routes.ts', '/hiring-requests'],
    ['offer-letter.routes.ts', '/offers'],
    ['employment-contract.routes.ts', '/contracts'],
    ['recruitment.routes.ts', ''],
  ]);
  for (const [filename, mount] of routes) {
    const source = readFileSync(new URL(`../../modules/recruitment/routes/${filename}`, import.meta.url), 'utf8');
    for (const match of source.matchAll(/router\.(get|post|patch|delete)\('([^']+)'/g)) {
      const path = `/recruitment${mount}${match[2] === '/' ? '' : match[2]}`.replace(/:([a-zA-Z]+)/g, '{$1}');
      const operation = paths[path]?.[match[1]];
      if (!operation) missing.push(`${match[1].toUpperCase()} ${path}`);
      else assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
    }
  }

  assert.deepEqual(missing, []);
});
