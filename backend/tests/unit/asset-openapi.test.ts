import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { openApiDocument } from '../../docs/openapi.js';
import { batchAssignmentSchema, batchReturnSchema } from '../../modules/it-management/validators/asset-assignment.validator.js';
import { assetRequestExamples } from '../../docs/openapi-asset-examples.js';

const paths = openApiDocument.paths as Record<string, any>;
test('all registered asset routes have authenticated documentation and concrete write schemas', () => {
    const source = readFileSync(new URL('../../modules/it-management/assets/routes/it-asset.routes.ts', import.meta.url), 'utf8');
    const routes = [...source.matchAll(/router\.(get|post|put|delete)\('([^']+)'/g)];
    assert.equal(routes.length, 45);
    for (const [, method, relative] of routes) {
        const path = '/it/assets' + (relative === '/' ? '' : relative.replace(/:([a-zA-Z]+)/g, '{$1}'));
        const operation = paths[path]?.[method];
        assert.ok(operation, `${method} ${path}`);
        assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
        assert.ok(operation.responses['403']);
        if (['post', 'put'].includes(method)) {
            const schema = operation.requestBody?.content['application/json'].schema;
            assert.ok(schema?.properties && Object.keys(schema.properties).length > 0, `${method} ${path} body`);
        }
    }
});
test('batch examples validate against the API and include conditions and files', () => {
    batchAssignmentSchema.parse(assetRequestExamples['post /it/assets/assign-batch'].assign.value);
    batchReturnSchema.parse(assetRequestExamples['post /it/assets/return-batch'].return.value);
    const schema = paths['/it/assets/assign-batch'].post.requestBody.content['application/json'].schema;
    assert.equal(schema.properties.assignments.maxItems, 100);
    assert.equal(schema.properties.assignments.items.properties.attachments.maxItems, 10);
    assert.ok(schema.properties.assignments.items.properties.assign_note);
});
test('query requirements and revision handling match current settings and workflow routes', () => {
    assert.equal(paths['/it/assets/categories'].get.parameters.find((p: any) => p.name === 'branchId').required, false);
    assert.equal(paths['/it/assets/approval-settings'].get.parameters.find((p: any) => p.name === 'branchId').required, true);
    assert.equal(paths['/it/assets/statuses/{statusId}'].delete.parameters.find((p: any) => p.name === 'version').required, true);
    const decision = paths['/it/assets/requests/{requestId}/decision'].post.requestBody.content['application/json'];
    assert.ok(decision.schema.required.includes('expected_revision'));
    assert.ok(decision.schema.properties.action.enum.includes('complete_repair'));
    assert.ok(decision.examples.completeRepair);
    assert.ok(paths['/it/management-data'].get.parameters.find((p: any) => p.name === 'all'));
});


test('management data and employee asset endpoints complete the documented asset surface', () => {
    for (const path of ['/it/management-data', '/employees/assets/catalog', '/employees/{id}/assets']) {
        assert.ok(paths[path]?.get, path);
        assert.deepEqual(paths[path].get.security, [{ bearerAuth: [] }]);
    }
    const count = Object.entries(paths).filter(([path]) => path.startsWith('/it/assets'))
        .reduce((total, [, item]) => total + ['get', 'post', 'put', 'delete'].filter(method => item[method]).length, 0);
    assert.equal(count, 45);
});
