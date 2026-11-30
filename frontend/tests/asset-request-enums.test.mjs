import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(url) {
    const exports = {};
    const code = ts.transpileModule(readFileSync(url, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function('exports', 'require', code)(exports, (name) => load(new URL(`${name}.ts`, url)));
    return exports;
}
const frontend = load(new URL('../src/features/it-assets-tools/it/assetRequestEnums.ts', import.meta.url));
const backend = load(
    new URL('../../backend/modules/it-management/assets/constants/asset-request.enums.ts', import.meta.url),
);
const labels = load(
    new URL('../src/features/it-assets-tools/it/components/assignments/workflowTypes.ts', import.meta.url),
);

test('frontend request statuses and actions match the backend API contract', () => {
    assert.deepEqual(frontend.AssetRequestStatus, backend.AssetRequestStatus);
    assert.deepEqual(frontend.AssetRequestAction, backend.AssetRequestAction);
});
test('every supported request status and action has a display label; legacy values remain readable', () => {
    for (const status of Object.values(backend.AssetRequestStatus)) assert.notEqual(labels.statusLabel(status), status);
    for (const action of Object.values(backend.AssetRequestAction)) assert.notEqual(labels.actionLabel(action), action);
    assert.equal(labels.statusLabel('legacy_pending'), 'legacy_pending');
});
