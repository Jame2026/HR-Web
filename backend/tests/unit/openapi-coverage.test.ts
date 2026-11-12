import assert from 'node:assert/strict';
import test from 'node:test';
import { openApiDocument } from '../../docs/openapi.js';

test('onboarding and offboarding routes are documented', () => {
  const paths = openApiDocument.paths as Record<string, Record<string, unknown>>;
  const expected = [
    ['post', '/onboarding/start'],
    ['get', '/onboarding/requests/{id}/activity'],
    ['get', '/onboarding/requests/{id}/requirements'],
    ['put', '/onboarding/requests/{id}/requirements'],
    ...['/onboarding/requests', '/onboarding/documents', '/onboarding/checklist-tasks', '/offboarding/requests', '/offboarding/tasks']
      .flatMap((base) => [
        ['get', base], ['post', base], ['get', `${base}/{id}`], ['patch', `${base}/{id}`], ['delete', `${base}/{id}`],
      ]),
  ];
  const missing = expected.filter(([method, path]) => !paths[path]?.[method]);
  assert.deepEqual(missing, []);
});
