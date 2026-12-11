import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

/** Drops comments, so an assertion about the markup cannot be satisfied by prose. */
function readCode(relPath) {
  return readFrontend(relPath)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

const barPath = "src/features/leave-holidays/leave/components/form/LeaveFormMobileActions.tsx";
const shellPath = "src/features/leave-holidays/leave/components/form/LeaveFormShell.tsx";

test("the form overlay is not a <dialog>, whose UA height blocks the scroll area", () => {
  const shell = readCode(shellPath);

  // `dialog { height: fit-content }` makes the panel grow past the viewport instead
  // of bounding the flex column, so the body below the fold is unreachable.
  assert.doesNotMatch(shell, /<dialog\b/);
  assert.match(shell, /role="dialog"[\s\S]*?aria-modal="true"/);
});

test("the panel stops above the dock, on a height the browser can resolve", () => {
  const shell = readCode(shellPath);
  const css = readFrontend("src/index.css");

  assert.match(shell, /leave-form-panel/);
  // The height below is what positions the panel's floor; a stray `bottom-0`
  // utility would read as if the panel ran under the dock.
  assert.doesNotMatch(shell, /leave-form-panel[^`]*\bbottom-0\b/);

  const panel = css.match(/\.leave-form-panel \{([^}]*)\}/);
  assert.ok(panel, "the panel must declare its own geometry");
  assert.match(panel[1], /--leave-form-bottom:\s*calc\(var\(--mobile-bottom-nav-height\)/);
  assert.match(panel[1], /bottom:\s*var\(--leave-form-bottom\)/);
  assert.match(
    panel[1],
    /height:\s*calc\(100vh - var\(--leave-form-top\) - var\(--leave-form-bottom\)\)/,
    "needs a 100vh fallback",
  );
  assert.match(
    panel[1],
    /height:\s*calc\(100dvh - var\(--leave-form-top\) - var\(--leave-form-bottom\)\)/,
    "needs the dvh height",
  );
});

test("the dock stays visible under an open form, and keeps its own layer", () => {
  const css = readFrontend("src/index.css");
  const dock = readFrontend("src/styles/mobile-navigation.css");
  const shell = readCode(shellPath);

  // Nothing may hide the dock for a leave form: it is part of the design now.
  const hidesDock = css.match(/^[^\n]*leave-form-open[^\n]*\.mobile-bottom-nav/m);
  assert.equal(hidesDock, null, "no leave-form rule may hide the bottom dock");
  assert.doesNotMatch(css, /\.create-leave-page-open \.mobile-bottom-nav/);

  const dockRule = dock.match(/\.mobile-glass-dock \{([^}]*)\}/);
  assert.ok(dockRule, "the dock rule must exist");
  const dockZ = Number(dockRule[1].match(/z-index:\s*(\d+)/)[1]);

  // The backdrop must stay under the dock, and the panel over it; the panel only
  // clears the dock geometrically, so the ordering keeps the dock on screen.
  const backdropZ = Number(shell.match(/bottom-0 z-\[(\d+)\]/)[1]);
  const panelZ = Number(shell.match(/leave-form-panel[^`]*z-\[(\d+)\]/)[1]);
  assert.ok(backdropZ < dockZ, `the backdrop (${backdropZ}) must sit under the dock (${dockZ})`);
  assert.ok(panelZ > dockZ, `the panel (${panelZ}) must sit over the dock (${dockZ})`);
});

test("the scrollable body contains its own scrolling on iOS", () => {
  const shell = readCode(shellPath);
  const css = readFrontend("src/index.css");

  assert.match(shell, /className="leave-form-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain/);

  const body = css.match(/\.leave-form-scroll \{([^}]*)\}/);
  assert.ok(body, "the scroll body rule must exist");
  assert.match(body[1], /overscroll-behavior:\s*contain/);
  assert.match(body[1], /-webkit-overflow-scrolling:\s*touch/);
});

test("the page behind is frozen on the root element, which is what iOS honours", () => {
  const shell = readCode(shellPath);
  const css = readFrontend("src/index.css");

  assert.match(shell, /document\.documentElement[\s\S]*?classList\.add\("leave-form-open"\)/);
  assert.match(shell, /classList\.remove\("leave-form-open"\)/);

  const lock = css.match(/html\.leave-form-open,\s*\n\s*html\.leave-form-open body \{([^}]*)\}/);
  assert.ok(lock, "the root scroll lock must exist");
  assert.match(lock[1], /overflow:\s*hidden\s*!important/);
});

test("the keyboard shortens the panel instead of burying the action bar", () => {
  const shell = readCode(shellPath);
  const bar = readCode(barPath);
  const css = readFrontend("src/index.css");

  assert.match(shell, /window\.visualViewport/);
  assert.match(shell, /setProperty\(\s*"--leave-form-viewport-height"/);
  assert.match(
    css,
    /height:\s*calc\(var\(--leave-form-viewport-height, 100dvh\) - var\(--leave-form-top\) - var\(--leave-form-bottom\)\)/,
  );

  // Absolute, so it rides the panel's keyboard-aware height rather than the viewport.
  assert.match(bar, /className="absolute bottom-0/);
});

test("the action bar needs no dock clearance, because the panel already stops above it", () => {
  const bar = readCode(barPath);

  assert.doesNotMatch(bar, /bottomNavHidden/);
  assert.doesNotMatch(bar, /--bottom-nav-height/);
  for (const file of ["CreateLeaveForm.tsx", "DirectCreateLeaveForm.tsx"]) {
    const source = readCode(`src/features/leave-holidays/leave/components/form/${file}`);
    assert.doesNotMatch(source, /bottomNavHidden/, `${file} must not pass the removed prop`);
  }
});

test("the form reserves more bottom padding than the action bar's own height", () => {
  const css = readFrontend("src/index.css");
  const bar = readCode(barPath);

  // The bar is pt-2 (8px) + a 46px button + pb-3 (12px); that stack covers content.
  assert.match(bar, /className="[^"]*\bpt-2\b/);
  assert.match(bar, /className="[^"]*\bpb-3\b/);
  assert.match(bar, /h-\[46px\]/);
  const barHeight = 8 + 46 + 12;

  const rule = css.match(/\.create-leave-page form\s*\{([^}]*)\}/);
  assert.ok(rule, "the create-leave form rule must exist");
  const padding = rule[1].match(/padding-bottom:\s*([\d.]+)rem/);
  assert.ok(padding, "the form must keep a bottom clearance");

  const reserved = Number(padding[1]) * 16;
  assert.ok(reserved > barHeight, `the ${reserved}px reserve must exceed the ${barHeight}px bar`);

  // The shell's own default must reserve the same, for forms without that class.
  assert.match(readCode(shellPath), /\bpb-20\b/);
});
