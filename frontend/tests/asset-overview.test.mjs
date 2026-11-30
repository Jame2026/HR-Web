import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(
    new URL('../src/features/it-assets-tools/it/components/assets/AssetOverview.tsx', import.meta.url),
    'utf8',
);
const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const enumExports = {};
const enumSource = readFileSync(
    new URL('../src/features/it-assets-tools/it/assetRequestEnums.ts', import.meta.url),
    'utf8',
);
new Function(
    'exports',
    ts.transpileModule(enumSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
)(enumExports);
const exports = {};
new Function('exports', 'require', code)(exports, (name) =>
    name === '../../assetRequestEnums'
        ? enumExports
        : name === '@/hooks/useUiText'
          ? { useUiText: () => (text) => text }
          : require(name),
);
const render = (props) => renderToStaticMarkup(React.createElement(exports.AssetOverview, { assets: [], ...props }));

test('summary counts open requests separately from stock and ignores closed and legacy requests', () => {
    const requests = [
        { kind: 'repair', status: 'pending_bu' },
        { kind: 'repair', status: 'in_repair' },
        { kind: 'purchase', status: 'pending_either' },
        { kind: 'purchase', status: 'approved' },
        { kind: 'purchase', status: 'purchased' },
        ...['received', 'completed', 'rejected', 'cancelled'].flatMap((status) =>
            ['repair', 'purchase'].map((kind) => ({ kind, status })),
        ),
        { status: 'pending_bu' },
    ];
    const markup = render({ requests });
    assert.match(markup, /Total Assets[\s\S]*?<dd>0/);
    assert.match(markup, /Repair Requests[\s\S]*?<dd>2/);
    assert.match(markup, /Purchase Requests[\s\S]*?<dd>3/);
    assert.equal((markup.match(/<dt>/g) || []).length, 6);
});

test('request counts show unavailable or loading states instead of misleading zeroes', () => {
    for (const props of [{ requestsLoading: true }, { requestsError: 'Failed' }]) {
        const markup = render({ requests: [], ...props });
        assert.equal((markup.match(/>—/g) || []).length, 2);
    }
    assert.match(render({ requests: [] }), /Repair Requests[\s\S]*?<dd>0/);
    assert.equal((render({}).match(/<dt>/g) || []).length, 4);
});
