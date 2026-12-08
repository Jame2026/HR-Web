import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { openApiDocument } from '../../docs/openapi.js';
import { batchAssignmentSchema, batchReturnSchema } from '../../modules/it-management/validators/asset-assignment.validator.js';
import { assetRequestExamples } from '../../docs/openapi-asset-examples.js';

const paths = openApiDocument.paths as Record<string, any>;
test('all registered asset routes have authenticated documentation and concrete write schemas', () => {
    const resources = { 'it-asset': '/it/assets', 'asset-assignments': '/it/assets/assignments', 'asset-returns': '/it/assets/returns', 'asset-transfers': '/it/assets/transfers' };
    let count = 0;
    for (const [file, prefix] of Object.entries(resources)) {
      const source = readFileSync(new URL(`../../modules/it-management/assets/routes/${file}.routes.ts`, import.meta.url), 'utf8');
      const routes = [...source.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)];
      count += routes.length;
      for (const [, method, relative] of routes) {
        const path = prefix + (relative === '/' ? '' : relative.replace(/:([a-zA-Z]+)/g, '{$1}'));
        const operation = paths[path]?.[method];
        assert.ok(operation, `${method} ${path}`);
        assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
        assert.ok(operation.responses['403']);
        if (['post', 'put', 'patch'].includes(method)) {
            const schema = operation.requestBody?.content['application/json'].schema;
            assert.ok(schema?.properties && Object.keys(schema.properties).length > 0 || schema?.anyOf?.length, `${method} ${path} body`);
        }
      }
    }
    assert.equal(count, 45);
});
test('batch examples validate against the API and include conditions and files', () => {
    batchAssignmentSchema.parse(assetRequestExamples['post /it/assets/assignments'].assign.value);
    batchReturnSchema.parse(assetRequestExamples['post /it/assets/returns'].return.value);
    const schema = paths['/it/assets/assignments'].post.requestBody.content['application/json'].schema.anyOf[0];
    assert.equal(schema.properties.assignments.maxItems, 100);
    assert.equal(schema.properties.assignments.items.properties.attachments.maxItems, 10);
    assert.ok(schema.properties.assignments.items.properties.assign_note);
});
test('query requirements and revision handling match current settings and workflow routes', () => {
    assert.equal(paths['/it/assets/categories'].get.parameters.find((p: any) => p.name === 'branchId').required, false);
    assert.equal(paths['/it/assets/approval-settings'].get.parameters.find((p: any) => p.name === 'branchId').required, true);
    assert.equal(paths['/it/assets/statuses/{id}'].delete.parameters.find((p: any) => p.name === 'version').required, true);
    const decision = paths['/it/assets/requests/{id}/decisions'].post.requestBody.content['application/json'];
    assert.ok(decision.schema.required.includes('expected_revision'));
    assert.ok(decision.schema.properties.action.enum.includes('complete_repair'));
    assert.ok(decision.examples.completeRepair);
    assert.ok(paths['/it/assets/overview'].get.parameters.find((p: any) => p.name === 'all'));
});


test('management data and employee asset endpoints complete the documented asset surface', () => {
    for (const path of ['/it/assets/overview', '/it/assets/catalog', '/it/assets/employees/{id}']) {
        assert.ok(paths[path]?.get, path);
        assert.deepEqual(paths[path].get.security, [{ bearerAuth: [] }]);
    }
    const count = Object.entries(paths).filter(([path]) => path.startsWith('/it/assets'))
        .reduce((total, [, item]) => total + ['get', 'post', 'put', 'patch', 'delete'].filter(method => item[method]).length, 0);
    assert.equal(count, 46);
});


test('partial edits and handover parts are documented and old paths are removed', () => {
    for (const path of ['/it/assets/assign', '/it/assets/assign-batch', '/it/assets/return-batch', '/it/assets/mine', '/it/assets/{id}/details', '/it/assets/records/{recordId}']) assert.equal(paths[path], undefined);
    for (const path of ['/it/assets/assignments/{id}', '/it/assets/transfers/{id}']) {
        const schema = paths[path].patch.requestBody.content['application/json'].schema;
        assert.deepEqual(schema.required, ['expected_revision']);
    }
    assert.ok(paths['/it/assets/assignments/{id}'].patch.parameters.find((p: any) => p.name === 'part'));
    assert.ok(paths['/it/assets/{id}'].patch);
    assert.equal(paths['/it/assets/{id}'].put, undefined);
});


test('nested resources are mounted before the generic asset ID route', () => {
    const source = readFileSync(new URL('../../routes/index.ts', import.meta.url), 'utf8');
    const assets = source.indexOf("apiRouter.use('/it/assets', itAssetRoutes)");
    assert.ok(assets >= 0);
    for (const resource of ['assignments', 'returns', 'transfers', 'overview']) {
        const position = source.indexOf(`apiRouter.use('/it/assets/${resource}',`);
        assert.ok(position >= 0 && position < assets, `${resource} must resolve before /it/assets/:id`);
        assert.equal(paths[`/it/asset-${resource}`], undefined);
    }
});


test('asset read routes and request subresources use the shared prefix', () => {
    for (const path of ['/it/management-data', '/employees/assets/catalog', '/employees/{id}/assets', '/it/assets/request-options', '/it/assets/requests/{requestId}/decision', '/it/assets/transfers/{eventId}', '/it/assets/statuses/{statusId}']) {
        assert.equal(paths[path], undefined, path);
    }
    const routes = readFileSync(new URL('../../modules/it-management/assets/routes/it-asset.routes.ts', import.meta.url), 'utf8');
    assert.ok(routes.includes("router.get('/catalog', employeeController.assetCatalog)"));
    assert.ok(routes.includes("router.get('/employees/:id', employeeController.assets)"));
    const employees = readFileSync(new URL('../../modules/employees/routes/employee.routes.ts', import.meta.url), 'utf8');
    assert.equal(employees.includes("router.get('/assets/catalog'"), false);
    assert.equal(employees.includes("router.get('/:id/assets'"), false);
    assert.ok(paths['/it/assets/catalog'].get.parameters.find((p: any) => p.name === 'branchId'));
});
