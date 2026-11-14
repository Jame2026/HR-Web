import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import i18next from 'i18next';

async function messages(language) {
  const directory = new URL(`../src/i18n/local/${language}/`, import.meta.url);
  const bundles = await Promise.all((await readdir(directory)).filter(name => name.endsWith('.ts')).map(async name => {
    const source = await readFile(new URL(name, directory), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const exports = {};
    new Function('exports', code)(exports);
    return exports.default;
  }));
  return Object.assign({}, ...bundles);
}
const [english, khmer] = await Promise.all([messages('en'), messages('km')]);

async function translator() {
  const instance = i18next.createInstance();
  await instance.init({ lng: 'en', fallbackLng: 'en', resources: {
    en: { translation: english }, km: { translation: khmer },
  }, interpolation: { escapeValue: false }, showSupportNotice: false });
  const scope = vm.createContext({});
  const source = await readFile(new URL('../src/i18n/ui-text.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = new vm.SourceTextModule(code, { context: scope });
  await module.link(() => new vm.SyntheticModule(['default'], function () { this.setExport('default', instance); }, { context: scope }));
  await module.evaluate();
  return { instance, text: module.namespace.uiText };
}

test('English and Khmer have matching, non-empty translation catalogues', () => {
  assert.deepEqual(Object.keys(english).sort(), Object.keys(khmer).sort());
  assert.ok(Object.keys(khmer).length > 9000);
  for (const [key, value] of Object.entries(khmer)) assert.ok(typeof value === 'string' && value.trim(), `Empty Khmer translation: ${key}`);
});

test('dynamic values are preserved in Khmer messages', () => {
  const placeholders = value => [...value.matchAll(/\{\{([^}]+)\}\}/g)].map(match => match[1]).sort();
  for (const key of Object.keys(english)) {
    const expected = placeholders(english[key]);
    // Khmer does not use the English plural "s" suffix in this reviewed message.
    if (key === 'ui.Are you sure you want to delete {{value0}} selected change status record{{value1}}? This action cannot be undone.') expected.splice(expected.indexOf('value1'), 1);
    assert.deepEqual(placeholders(khmer[key]), expected, key);
    assert.ok(!/XPH\s*\d+\s*X/i.test(khmer[key]), `Unrestored placeholder: ${key}`);
  }
});

test('switching languages updates navigation, forms, and filter labels', async () => {
  const { instance, text } = await translator();
  for (const label of ['Employees', 'Payroll', 'Attendance', 'Password', 'Apply', 'Cancel']) {
    assert.equal(text(label), label);
  }
  await instance.changeLanguage('km');
  for (const label of ['Employees', 'Payroll', 'Attendance', 'Password', 'Apply', 'Cancel']) {
    assert.match(text(label), /[\u1780-\u17ff]/, label);
  }
  const message = text('Actions for {{name}}', { name: 'Sample Person' });
  assert.ok(message.includes('Sample Person'));
  assert.match(message, /[\u1780-\u17ff]/);
  await instance.changeLanguage('en');
  assert.equal(text('Employees'), 'Employees');
});

test('localization preserves custom data, React nodes, option IDs, and absent values', async () => {
  const { instance, text } = await translator();
  await instance.changeLanguage('km');
  const record = { id: 'branch:sample', name: 'Sample Custom Branch' };
  const node = { type: 'span', props: { children: 'A name' } };
  for (const value of [record, node, undefined, null, 42, false, 'has_account', 'branch:sample', 'Sample Custom Branch']) assert.equal(text(value), value);
});

test('local bundles load once per language and can retry a failed local import', async () => {
  let englishLoads = 0;
  let khmerLoads = 0;
  const code = ts.transpileModule(await readFile(new URL('../src/i18n/local/index.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = new vm.SourceTextModule(code, {
    context: vm.createContext({}),
    initializeImportMeta(meta) {
      meta.glob = () => ({
        './en/ui.ts': async () => { englishLoads++; return { default: english }; },
        './km/ui.ts': async () => { khmerLoads++; if (khmerLoads === 1) throw new Error('Temporary chunk failure'); return { default: khmer }; },
      });
    },
  });
  await module.link(() => { throw new Error('Unexpected external dependency'); });
  await module.evaluate();
  const { loadMessages } = module.namespace;
  const first = loadMessages('en');
  assert.equal(loadMessages('en-US'), first);
  await first;
  assert.equal(englishLoads, 1);
  assert.equal(khmerLoads, 0);
  await assert.rejects(loadMessages('km'), /Temporary chunk failure/);
  await loadMessages('km');
  assert.equal(khmerLoads, 2);
  await assert.rejects(loadMessages('unsupported'), /Unsupported UI language/);
});

test('language changes preload resources and the latest selection wins', async () => {
  const instance = i18next.createInstance();
  const init = instance.init.bind(instance);
  instance.init = (options, ...rest) => init({ ...options, showSupportNotice: false }, ...rest);
  let resolveKhmer;
  const khmerChunk = new Promise(resolve => { resolveKhmer = resolve; });
  const document = { documentElement: { lang: '' } };
  const code = ts.transpileModule(await readFile(new URL('../src/i18n/index.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = vm.createContext({ document });
  const dependencies = {
    i18next: { default: instance },
    'react-i18next': { initReactI18next: { type: '3rdParty', init() {} } },
    'i18next-browser-languagedetector': { default: { type: 'languageDetector', init() {}, detect: () => 'en', cacheUserLanguage() {} } },
    './local/index': { loadMessages: language => language === 'km' ? khmerChunk : Promise.resolve(english) },
  };
  const module = new vm.SourceTextModule(code, { context });
  await module.link(specifier => new vm.SyntheticModule(Object.keys(dependencies[specifier]), function () {
    for (const [key, value] of Object.entries(dependencies[specifier])) this.setExport(key, value);
  }, { context }));
  await module.evaluate();
  if (!instance.isInitialized) await new Promise(resolve => instance.on('initialized', resolve));
  const first = module.namespace.changeUiLanguage('km');
  assert.equal(instance.language, 'en');
  const latest = module.namespace.changeUiLanguage('en');
  resolveKhmer(khmer);
  await Promise.all([first, latest]);
  assert.equal(instance.language, 'en');
  await module.namespace.changeUiLanguage('km');
  assert.equal(instance.language, 'km');
  assert.equal(document.documentElement.lang, 'km');
});
