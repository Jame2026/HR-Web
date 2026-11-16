import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the real handlers with deterministic clocks and pointer-capture APIs.
// These checks cover interaction state, not browser rendering.
async function hook(file, name, args = []) {
  let now = 0;
  let nextTimer = 0;
  const timers = new Map();
  const listeners = new Map();
  const states = [];
  const cleanup = [];
  const react = {
    useState(initial) {
      const index = states.length;
      states.push(initial);
      return [initial, value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
    },
    useRef: current => ({ current }),
    useCallback: fn => fn,
    useEffect(fn) { const dispose = fn(); if (dispose) cleanup.push(dispose); },
  };
  const scope = vm.createContext({
    setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, { at: now + delay, fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    window: {
      addEventListener(event, fn) { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event).add(fn); },
      removeEventListener(event, fn) { listeners.get(event)?.delete(fn); },
    },
  });
  const source = await readFile(new URL(`../src/components/layout/${file}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = new vm.SourceTextModule(code, { context: scope });
  await module.link(() => new vm.SyntheticModule(Object.keys(react), function () {
    for (const [key, value] of Object.entries(react)) this.setExport(key, value);
  }, { context: scope }));
  await module.evaluate();
  const api = module.namespace[name](...args);
  return {
    api, timers,
    get value() { return states[0]; },
    advance(ms) {
      const end = now + ms;
      while (true) {
        const entry = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!entry) break;
        now = entry[1].at;
        timers.delete(entry[0]);
        entry[1].fn();
      }
      now = end;
    },
    blur() { listeners.get('blur')?.forEach(fn => fn()); },
    unmount() { cleanup.forEach(fn => fn()); },
  };
}

async function mobile() {
  const selected = [];
  const h = await hook('useMobileNavGesture.ts', 'useMobileNavGesture', [5, index => selected.push(index)]);
  const captures = new Set();
  const element = {
    getBoundingClientRect: () => ({ left: 100, right: 600, top: 400, bottom: 480, width: 500 }),
    hasPointerCapture: id => captures.has(id),
    setPointerCapture: id => captures.add(id),
    releasePointerCapture: id => captures.delete(id),
  };
  return Object.assign(h, {
    selected, captures,
    event: (overrides = {}) => ({
      pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0,
      clientX: 140, clientY: 440, currentTarget: element, target: element,
      defaultPrevented: false, stopped: false, detail: 1,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.stopped = true; },
      ...overrides,
    }),
  });
}

test('a quick tap never shows the lens and retains native link activation', async () => {
  const h = await mobile();
  h.api.handlers.onPointerDown(h.event());
  h.advance(80);
  const up = h.event();
  h.api.handlers.onPointerUp(up);
  h.advance(500);
  assert.equal(h.value, null);
  assert.equal(up.defaultPrevented, false);
  assert.deepEqual(h.selected, []);
  const click = h.event();
  h.api.handlers.onClickCapture(click);
  assert.equal(click.defaultPrevented, false);
});

test('holding shows a temporary lens, selects once on release, and suppresses a duplicate click', async () => {
  const h = await mobile();
  h.api.handlers.onPointerDown(h.event());
  assert.equal(h.value, null);
  h.advance(180);
  assert.equal(h.value.index, 0);
  assert.equal(h.captures.has(1), true);
  h.api.handlers.onPointerUp(h.event());
  assert.equal(h.value, null);
  assert.equal(h.captures.size, 0);
  assert.deepEqual(h.selected, [0]);
  const click = h.event();
  h.api.handlers.onClickCapture(click);
  assert.equal(click.defaultPrevented, true);
  const keyboardClick = h.event({ detail: 0 });
  h.api.handlers.onClickCapture(keyboardClick);
  assert.equal(keyboardClick.defaultPrevented, false);
});

test('swiping previews intermediate tabs and activates only the release destination', async () => {
  const h = await mobile();
  h.api.handlers.onPointerDown(h.event());
  h.api.handlers.onPointerMove(h.event({ clientX: 350 }));
  assert.equal(h.value.index, 2);
  assert.deepEqual(h.selected, []);
  h.api.handlers.onPointerMove(h.event({ clientX: 560 }));
  assert.equal(h.value.index, 4);
  h.api.handlers.onPointerUp(h.event({ clientX: 560 }));
  assert.deepEqual(h.selected, [4]);
  assert.equal(h.value, null);
});

test('vertical scrolling and release outside the navbar do not navigate', async () => {
  const scroll = await mobile();
  scroll.api.handlers.onPointerDown(scroll.event());
  scroll.api.handlers.onPointerMove(scroll.event({ clientY: 460 }));
  scroll.advance(500);
  assert.equal(scroll.value, null);
  assert.deepEqual(scroll.selected, []);
  const outside = await mobile();
  outside.api.handlers.onPointerDown(outside.event());
  outside.advance(180);
  outside.api.handlers.onPointerUp(outside.event({ clientX: 700 }));
  assert.equal(outside.value, null);
  assert.deepEqual(outside.selected, []);
});

test('capture transfer from a touched link preserves the gesture; cancel and Escape clear it', async () => {
  const h = await mobile();
  h.api.handlers.onPointerDown(h.event());
  h.advance(180);
  h.api.handlers.onLostPointerCapture(h.event({ target: {} }));
  assert.equal(h.value.index, 0);
  h.api.handlers.onPointerCancel(h.event({ pointerId: 2 }));
  assert.equal(h.value.index, 0);
  h.api.handlers.onKeyDown({ key: 'Escape' });
  assert.equal(h.value, null);
  assert.equal(h.captures.size, 0);
  const click = h.event();
  h.api.handlers.onClickCapture(click);
  assert.equal(click.defaultPrevented, true);
  h.api.handlers.onPointerDown(h.event());
  h.advance(180);
  h.api.handlers.onPointerCancel(h.event());
  assert.equal(h.value, null);
  assert.deepEqual(h.selected, []);
});

test('unmounting or losing window focus cancels pending holds', async () => {
  for (const cleanup of ['unmount', 'blur']) {
    const h = await mobile();
    h.api.handlers.onPointerDown(h.event());
    h[cleanup]();
    h.advance(500);
    assert.equal(h.value, null);
    assert.equal(h.timers.size, 0);
    assert.deepEqual(h.selected, []);
  }
});

test('sidebar edge movement has a grace period, and re-entry cancels collapse', async () => {
  const h = await hook('sidebar/useSidebarHover.ts', 'useSidebarHover');
  h.api.onPointerEnter({ pointerType: 'mouse' });
  assert.equal(h.value, true);
  h.api.onPointerLeave();
  h.advance(100);
  assert.equal(h.value, true);
  h.api.onPointerEnter({ pointerType: 'mouse' });
  h.advance(500);
  assert.equal(h.value, true);
  h.api.onPointerLeave();
  h.advance(140);
  assert.equal(h.value, false);
});

test('sidebar touch input does not open hover mode, and blur or unmount clears timers', async () => {
  const h = await hook('sidebar/useSidebarHover.ts', 'useSidebarHover');
  h.api.onPointerEnter({ pointerType: 'touch' });
  assert.equal(h.value, false);
  h.api.onPointerEnter({ pointerType: 'mouse' });
  h.api.onPointerLeave();
  h.blur();
  assert.equal(h.value, false);
  assert.equal(h.timers.size, 0);
  h.api.onPointerEnter({ pointerType: 'mouse' });
  h.api.onPointerLeave();
  h.unmount();
  assert.equal(h.timers.size, 0);
});

test('sidebar edge toggle appears on hover or direct keyboard focus only', async () => {
  const css = await readFile(new URL('../src/styles/sidebar-navigation.css', import.meta.url), 'utf8');
  assert.match(css, /\.sidebar-edge-toggle\s*\{[^}]*opacity:\s*0;/s);
  assert.match(css, /\.workspace-sidebar:hover \.sidebar-edge-toggle,\s*\.sidebar-edge-toggle:focus-visible,\s*\.mobile-menu-panel \.sidebar-edge-toggle\s*\{\s*opacity:\s*1;\s*\}/);
  assert.doesNotMatch(css, /\.workspace-sidebar:focus-within \.sidebar-edge-toggle/);
});
