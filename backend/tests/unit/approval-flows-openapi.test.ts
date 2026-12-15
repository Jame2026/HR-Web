import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { openApiDocument } from '../../docs/openapi.js';

const paths = openApiDocument.paths as Record<string, any>;

test('every Approval Flows route is documented with authentication, errors and a concrete body schema', () => {
  const source = readFileSync(new URL('../../modules/approval-flows/approval-flow.routes.ts', import.meta.url), 'utf8');
  const routes = [...source.matchAll(/approvalFlowRoutes\.(get|post|put|delete)\('([^']+)'/g)];
  assert.equal(routes.length, 17);
  for (const [, method, relative] of routes) {
    const path = `/approval-flows${relative.replace(/:([a-zA-Z]+)/g, '{$1}')}`;
    const operation = paths[path]?.[method];
    assert.ok(operation, `${method} ${path} is documented`);
    assert.deepEqual(operation.tags, ['Approval flows']);
    assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
    assert.ok(operation.responses['403'] && operation.responses['409'], `${method} ${path} errors`);
    if (method === 'post' || method === 'put') {
      const schema = operation.requestBody?.content['application/json'].schema;
      assert.ok(schema?.properties && Object.keys(schema.properties).length > 0 || schema?.items, `${method} ${path} body`);
    }
  }
});

test('decision, preview and assignment docs match what the API validates', () => {
  const decision = paths['/approval-flows/reviews/{id}/decisions'].post.requestBody.content['application/json'].schema;
  assert.deepEqual(decision.properties.action.enum, ['approve', 'reject', 'cancel']);
  assert.deepEqual([...decision.required].sort(), ['action', 'remark', 'version']);
  const preview = paths['/approval-flows/preview'].get.parameters;
  assert.equal(preview.find((p: any) => p.name === 'employeeId').required, true);
  assert.equal(preview.find((p: any) => p.name === 'module').required, true);
  const assignment = paths['/approval-flows/assignments'].post.requestBody.content['application/json'].schema;
  assert.ok(!assignment.required.includes('approval_conditions'), 'the deprecated field is optional');
  assert.ok(openApiDocument.tags.some(item => item.name === 'Approval flows'));
});

test('time request void is documented with its required reason', () => {
  const operation = paths['/attendance/time-requests/{id}/void']?.post;
  assert.ok(operation);
  const schema = operation.requestBody.content['application/json'].schema;
  assert.deepEqual(schema.required, ['remark']);
  assert.equal(schema.properties.remark.maxLength, 4000);
});
