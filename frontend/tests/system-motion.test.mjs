import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the actual provider's lifecycle with deterministic DOM/GSAP adapters.
// Browser rendering and easing are intentionally not simulated here.
const source = await readFile(new URL('../src/app/providers/SystemMotion.tsx', import.meta.url), 'utf8');
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function setup({ reduced = false, initial = [] } = {}) {
  const tweens = [];
  const contexts = [];
  let cleanup;
  let observer;
  const listeners = new Set();
  const preference = {
    matches: reduced,
    addEventListener: (_event, fn) => listeners.add(fn),
    removeEventListener: (_event, fn) => listeners.delete(fn),
  };
  class Element {
    constructor(motion = 'popover') {
      this.dataset = { motion };
      this.isConnected = true;
      this.hidden = false;
      this.children = [];
      this.parentElement = null;
    }
    matches(selector) { return selector.includes('[data-motion]') && Boolean(this.dataset.motion); }
    closest(selector) { return this.dataset.motion === 'none' ? this : this.parentElement?.closest(selector); }
    getClientRects() { return this.hidden ? [] : [{}]; }
    querySelectorAll() { return this.children; }
  }
  const body = new Element('');
  body.children = initial.map(kind => new Element(kind));
  const gsap = {
    context(fn) {
      const context = { reverted: false, revert() { this.reverted = true; } };
      contexts.push(context);
      fn();
      return context;
    },
    from(element, options) { tweens.push({ element, options }); },
  };
  const scope = vm.createContext({
    HTMLElement: Element,
    window: { matchMedia: () => preference },
    document: { body },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; observer = this; }
      observe(_root, options) { this.options = options; }
      disconnect() { this.disconnected = true; }
    },
  });
  const module = new vm.SourceTextModule(javascript, { context: scope });
  await module.link(specifier => new vm.SyntheticModule(
    specifier === 'react' ? ['useLayoutEffect'] : ['gsap'],
    function () {
      if (specifier === 'react') this.setExport('useLayoutEffect', effect => { cleanup = effect(); });
      else this.setExport('gsap', gsap);
    }, { context: scope },
  ));
  await module.evaluate();
  module.namespace.SystemMotion();
  return {
    Element, tweens, contexts, observer, listeners, cleanup,
    add: (...elements) => observer.callback([{ type: 'childList', addedNodes: elements }]),
    change: element => observer.callback([{ type: 'attributes', target: element }]),
    reduce(value) { preference.matches = value; listeners.forEach(fn => fn()); },
  };
}

test('new surfaces animate once; closing and reopening replays the entrance', async () => {
  const h = await setup();
  const menu = new h.Element();
  h.add(menu);
  h.change(menu);
  assert.equal(h.tweens.length, 1);
  menu.dataset.state = 'closed';
  h.change(menu);
  assert.equal(h.contexts[0].reverted, true);
  menu.dataset.state = 'open';
  h.change(menu);
  assert.equal(h.tweens.length, 2);
  h.cleanup();
});

test('reduced motion skips entrances and live preference changes stop active motion', async () => {
  const h = await setup({ reduced: true });
  h.add(new h.Element());
  assert.equal(h.tweens.length, 0);
  h.reduce(false);
  h.add(new h.Element());
  assert.equal(h.tweens.length, 1);
  h.reduce(true);
  assert.equal(h.contexts[0].reverted, true);
  h.cleanup();
});

test('batch limits keep large tables responsive and dialogs preserve positioning', async () => {
  const h = await setup();
  h.add(...Array.from({ length: 100 }, () => new h.Element('row')));
  assert.equal(h.tweens.length, 20);
  assert.ok(h.tweens.every(({ options }) => options.delay <= 0.15));
  h.add(new h.Element('dialog'));
  const options = h.tweens.at(-1).options;
  assert.equal(options.scale, undefined);
  assert.equal(options.y, undefined);
  assert.equal(options.x, undefined);
  h.cleanup();
});

test('completion, detached nodes, and unmount restore styles and release observers', async () => {
  const h = await setup();
  const menu = new h.Element();
  h.add(menu);
  h.tweens[0].options.onComplete();
  assert.equal(h.contexts[0].reverted, true);
  const dialog = new h.Element('dialog');
  h.add(dialog);
  dialog.isConnected = false;
  h.add();
  assert.equal(h.contexts[1].reverted, true);
  h.add(new h.Element('toast'));
  h.cleanup();
  assert.ok(h.contexts.every(context => context.reverted));
  assert.equal(h.observer.disconnected, true);
  assert.equal(h.listeners.size, 0);
  assert.deepEqual(Array.from(h.observer.options.attributeFilter), ['data-state', 'hidden']);
});

test('opt-out and hidden surfaces remain untouched; initial batches are capped', async () => {
  const h = await setup({ initial: Array(30).fill('card') });
  assert.equal(h.tweens.length, 20);
  const hidden = new h.Element();
  hidden.hidden = true;
  h.add(new h.Element('none'), hidden);
  assert.equal(h.tweens.length, 20);
  hidden.hidden = false;
  h.change(hidden);
  assert.equal(h.tweens.length, 21);
  h.cleanup();
});
