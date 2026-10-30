import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { openApiDocument } from '../../docs/openapi.js';

test('every candidate route is documented and authenticated in OpenAPI', () => {
  const source = readFileSync(new URL('../../routes/candidate.routes.ts', import.meta.url), 'utf8');
  const paths = openApiDocument.paths as Record<string, Record<string, { security?: unknown }>>;
  for (const match of source.matchAll(/router\.(get|post|patch|delete)\('([^']+)'/g)) {
    const path = `/recruitment${match[2]}`.replace(/:([a-zA-Z]+)/g, '{$1}');
    const operation = paths[path]?.[match[1]];
    assert.ok(operation, `${match[1]} ${path}`);
    assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
  }
});
