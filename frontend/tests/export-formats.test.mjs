import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../src/', import.meta.url));
function sources(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? sources(file) : /\.tsx?$/.test(file) ? [file] : [];
  });
}
const files = sources(path.join(root, 'features'));

test('no module implements a CSV download or exposes a named CSV export handler', () => {
  for (const file of files.filter(file => !file.includes(`${path.sep}templates${path.sep}`))) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /text\/csv|\b(?:export\w*CSV|downloadCSV|onExportCSV|handleExportCSV)\b/i, file);
  }
});

function menu(file) {
  const cache = new Map();
  const noop = () => {};
  const exportsStub = new Proxy({}, { get: (_, key) => key === '__esModule' ? true : noop });
  const react = {
    ...React,
    memo: component => component,
    useState: initial => [initial === false ? true : typeof initial === 'function' ? initial() : initial, noop],
    useEffect: noop,
    useRef: current => ({ current }),
    useCallback: fn => fn,
    useMemo: fn => fn(),
  };
  const renderChildren = ({ children }) => React.createElement(React.Fragment, null, children);
  const dropdownStub = {
    DropdownMenu: renderChildren,
    DropdownMenuTrigger: renderChildren,
    DropdownMenuContent: renderChildren,
    DropdownMenuItem: renderChildren,
    DropdownMenuLabel: renderChildren,
    DropdownMenuSeparator: renderChildren,
    DropdownMenuGroup: renderChildren,
    DropdownMenuPortal: renderChildren,
    DropdownMenuRadioGroup: renderChildren,
    DropdownMenuRadioItem: renderChildren,
  };
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename);
    const exports = {};
    cache.set(filename, exports);
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const resolve = specifier => {
      if (specifier === 'react') return react;
      if (specifier === '@/shared/components/ui/dropdown-menu') return dropdownStub;
      if (specifier === '@/hooks/useUiText') return { useUiText: () => text => text };
      if (specifier === '@/i18n/ui-text') return { uiText: text => text };
      if (specifier === '@/i18n/locale') return { getUiLocale: () => 'en-US' };
      if (specifier === '@/features/recruitment-onboarding') return exportsStub;
      if (/exportUtils|\/exports\b|selfServiceApi|recordLookups|recordTable|apiClient/.test(specifier)) return exportsStub;
      if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return require(specifier);
      const base = specifier.startsWith('@/') ? path.join(root, specifier.slice(2)) : path.resolve(path.dirname(filename), specifier);
      const dependency = ['.tsx', '.ts', '/index.tsx', '/index.ts'].map(suffix => base + suffix).find(existsSync);
      if (!dependency) throw new Error(`Cannot resolve ${specifier} from ${filename}`);
      return load(dependency);
    };
    new Function('require', 'exports', code)(resolve, exports);
    return exports;
  }
  return load(file);
}

const menuFiles = files.filter(file => /(?:ExportMenu|ReportsHeader|AuditHeader)\.tsx$/.test(file));
assert.ok(menuFiles.length >= 20, 'Cover export menus across the application');
for (const file of menuFiles) {
  test(`${path.relative(root, file)} retains non-CSV formats`, () => {
    const module = menu(file);
    const component = Object.values(module).find(value => typeof value === 'function');
    assert.ok(component, `Exported component missing: ${file}`);
    const props = new Proxy({
      activeTab: 'attendance', tab: 'plans', activeModule: 'attendance', periodMode: 'month', selectedMonth: '2026-11',
      currentDate: new Date('2026-11-16T00:00:00Z'), selectedDate: '2026-11-16', month: 10, year: 2026,
      employee: { id: 'example' }, exporting: null, disabled: false,
      reportDataLength: 1,
      dateFrom: '2026-11-01', dateTo: '2026-11-30', isDateScoped: false,
    }, { get: (target, key) => key in target ? target[key] : String(key).startsWith('on') ? () => {} : [{}] });
    const markup = renderToStaticMarkup(component(props));
    assert.doesNotMatch(markup, /\bCSV\b|\.csv\b/i);
    if (/AddEmployeeExportMenu|HiringInfoExportMenu/.test(file)) assert.match(markup, /Word|\.docx/i);
    else assert.match(markup, /Excel|XLSX|\.xlsx/i);
    if (file.endsWith('AssetExportMenu.tsx')) assert.match(markup, /JSON/);
    else assert.match(markup, /PDF|\.pdf/i);
  });
}

test('CSV imports remain supported for employee, recruitment and NSSF data', () => {
  for (const relative of [
    'features/employees-hr/employees/components/import/ImportDropzone.tsx',
    'features/recruitment-onboarding/recruitment/components/modals/ImportHiringInfoModal.tsx',
    'features/payroll-finance/benefits/components/NssfImportDropZone.tsx',
  ]) assert.match(readFileSync(path.join(root, relative), 'utf8'), /accept\s*=\s*["'][^"']*\.csv/);
});

function spreadsheetModule() {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename);
    const exports = {};
    cache.set(filename, exports);
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('require', 'exports', code)(specifier => load(path.resolve(path.dirname(filename), specifier + '.ts')), exports);
    return exports;
  }
  return load(path.join(root, 'lib/xlsx.ts'));
}

for (const [relative, sheet, fixture] of [
  ['features/missions/hooks/useMissionsData.ts', 'Missions', { title: 'Visit, "North" office', description: 'Visit, "North" office', mission_type: 'Official Mission', employees: { employee_code: 'EMP-1' } }],
  ['features/working-outside/hooks/useWorkingOutsideData.ts', 'Working Outside', { work_type: 'Customer, "North" visit', employees: { employee_code: 'EMP-1' } }],
]) {
  test(`${sheet} Excel action creates an XLSX workbook with unescaped cell values`, async () => {
    const sourceFile = ts.createSourceFile(relative, readFileSync(path.join(root, relative), 'utf8'), ts.ScriptTarget.Latest, true);
    let initializer;
    function find(node) {
      if (ts.isVariableDeclaration(node) && node.name.getText(sourceFile) === 'handleExportExcel') initializer = node.initializer.getText(sourceFile);
      ts.forEachChild(node, find);
    }
    find(sourceFile);
    assert.ok(initializer);
    const xlsx = spreadsheetModule();
    let saved;
    const exports = {};
    const code = ts.transpileModule(`export const callback = ${initializer};`, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('require', 'exports', 'useCallback', 'filteredMissions', 'filteredRecords', 'toast', 'appUiText', 'formatKhmerFullName', 'formatDMY', code)(
      specifier => { assert.equal(specifier, 'xlsx'); return { ...xlsx, writeFile: async (workbook, filename) => { saved = { workbook, filename, buffer: await xlsx.generateXlsxBuffer(workbook) }; } }; },
      exports, fn => fn, [fixture], [fixture], { info() {}, success() {}, error(message) { throw new Error(message); } },
      text => text, () => 'Example, "Employee"', () => '16/11/2026',
    );
    await exports.callback();
    assert.match(saved.filename, /\.xlsx$/);
    assert.equal(saved.workbook.SheetNames[0], sheet);
    const cells = saved.workbook.Sheets[sheet].data[1];
    assert.ok(cells.includes('Example, "Employee"'));
    assert.equal(cells[0], 1);
    assert.deepEqual([...new Uint8Array(saved.buffer).slice(0, 2)], [80, 75], 'XLSX is a ZIP workbook, not text with a renamed extension');
  });
}
