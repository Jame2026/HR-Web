import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

function readCss(relPath) {
  return readFrontend(relPath).replace(/\/\*[\s\S]*?\*\//g, "");
}

function cssRule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rule = css.match(new RegExp(`${escaped} \\{([^}]*)\\}`));
  assert.ok(rule, `${selector} rule must exist`);
  return rule[1];
}

const dockCss = readCss("src/styles/mobile-navigation.css");

test("the dock does not add safe-area insets on top of its own gutters", () => {
  const dock = cssRule(dockCss, ".mobile-glass-dock");

  assert.doesNotMatch(
    dock,
    /calc\(\s*\d+px\s*\+\s*env\(\s*safe-area-inset-(?:bottom|left|right)/,
    "dock gutters must not add fixed padding on top of safe-area insets",
  );

  // Insets still have to be reserved, so the dock clears the home indicator and landscape notches.
  assert.match(
    dock,
    /padding-bottom:\s*max\(\s*\d+px\s*,\s*env\(\s*safe-area-inset-bottom\s*,\s*0px\s*\)\s*\)/,
  );
  assert.match(
    dock,
    /padding-left:\s*max\(\s*\d+px\s*,\s*env\(\s*safe-area-inset-left\s*,\s*0px\s*\)\s*\)/,
  );
  assert.match(
    dock,
    /padding-right:\s*max\(\s*\d+px\s*,\s*env\(\s*safe-area-inset-right\s*,\s*0px\s*\)\s*\)/,
  );

  // A plain gutter survives as the fallback where max() is unsupported.
  assert.match(dock, /padding:\s*[^;]*\b\d+px\b[^;]*;/);
  assert.match(dock, /align-items:\s*center/);
});

test("mobile layout tracks 100dvh and sets scroll-padding-bottom for the fixed dock", () => {
  const css = readCss("src/index.css");
  assert.match(css, /\.app-viewport-shell[\s\S]*?\.app-content\s*\{[^}]*min-height:\s*100vh;\s*min-height:\s*100dvh;/);
  assert.match(css, /scroll-padding-bottom:\s*calc\(\s*var\(--mobile-bottom-nav-height\)\s*\+\s*env\(\s*safe-area-inset-bottom\s*,\s*0px\s*\)\s*\)/);
});

test("the bottom reserve matches the dock, so content is not cut off behind it", () => {
  const css = readCss("src/index.css");
  const body = cssRule(css, ".app-main-body");

  // The reserve grows with the inset, so it stays ahead of the dock on a phone.
  assert.match(body, /padding-bottom:\s*calc\(\s*var\(--mobile-bottom-nav-height\)\s*\+\s*env\(\s*safe-area-inset-bottom\s*,\s*0px\s*\)\s*\)/);

  const height = css.match(/--mobile-bottom-nav-height:\s*([\d.]+)rem/);
  assert.ok(height, "the dock height token must exist");
  const token = Number(height[1]) * 16;

  // The token measures the dock above its bottom safe-area inset: the compact tab (48px)
  // plus the nav's own 4px padding and 1px borders, and the wide branch's 52px
  // tab plus 6px padding and 1px borders, plus the 8px bottom floor.
  const compactNav = 48 + 4 * 2 + 1 * 2;
  const wideNav = 52 + 6 * 2 + 1 * 2;
  assert.ok(token >= compactNav + 8, `the ${token}px token must clear the compact dock`);
  assert.ok(token >= wideNav + 8, `the ${token}px token must clear the wide nav body`);
});

test("fixed detail panels stay bounded by top and bottom:0 so Attachment Info clears the bottom dock", () => {
  const css = readCss("src/index.css");
  const panel = cssRule(css, ".leave-detail-panel");
  assert.doesNotMatch(panel, /height:\s*100(?:vh|dvh)/, "fixed detail panels must not override bottom:0 with 100vh/100dvh");
  assert.match(panel, /height:\s*auto/);

  const outsideDetail = readFrontend("src/features/working-outside/components/OutsideWorkDetailView.tsx");
  assert.match(outsideDetail, /leave-detail-panel/);
  assert.match(outsideDetail, /\bbottom-0\b/);
  assert.match(outsideDetail, /pb-\[calc\(var\(--mobile-bottom-nav-height\)\+env\(safe-area-inset-bottom,0px\)\)\]/);
});

test("the dock keeps its own layer and stays mounted above content", () => {
  const dock = cssRule(dockCss, ".mobile-glass-dock");
  assert.match(dock, /position:\s*fixed/);
  assert.match(dock, /inset:\s*auto 0 0/);

  const zIndex = dock.match(/z-index:\s*(\d+)/);
  assert.ok(zIndex, "the dock needs an explicit stacking order");
  // Leave detail/form overlays reason about this value; keep it non-zero and sane.
  const z = Number(zIndex[1]);
  assert.ok(z > 0 && z < 100, `unexpected dock z-index ${z}`);
});

test("nav items stay vertically centred with a stable tab height", () => {
  const item = cssRule(dockCss, ".mobile-glass-item");
  assert.match(item, /justify-content:\s*center/);
  assert.match(item, /min-height:\s*\d+px/);

  // The compact branch must only shrink the tab, never grow the dock back up.
  const compact = dockCss.match(/@media \(max-width: 520px\) \{([\s\S]*?)\n\}/);
  assert.ok(compact, "the compact breakpoint must exist");
  assert.doesNotMatch(compact[1], /\.mobile-glass-dock\s*\{/);
});

test("the viewport opts into safe-area insets, so env() is not always zero", () => {
  const html = readFrontend("index.html");
  assert.match(html, /name="viewport"/);
  assert.match(html, /viewport-fit=cover/);
});
