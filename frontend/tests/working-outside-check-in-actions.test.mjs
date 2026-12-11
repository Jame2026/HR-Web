import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

const actions = readFrontend("src/features/working-outside/components/WorkingOutsideCheckInActions.tsx");

test("Working Outside renders Check In and Check Out together at every breakpoint", () => {
  // Both labels live in the same always-rendered pair, not in a breakpoint-gated block.
  assert.match(actions, /<div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:justify-end">/);
  assert.match(actions, /\$ui\("Check In"\)/);
  assert.match(actions, /\$ui\("Check Out"\)/);

  // The old design showed a single state-dependent button above `sm`, so these markers must be gone.
  assert.doesNotMatch(actions, /separateMobileButtons/);
  assert.doesNotMatch(actions, /sm:hidden/);
  assert.doesNotMatch(actions, /max-sm:hidden/);
});

test("each button is disabled only by its own preconditions", () => {
  const checkInButton = actions.match(/variant=\{checkInEnabled \? "default" : "outline"\}[\s\S]*?<\/Button>/);
  const checkOutButton = actions.match(/variant="outline" className=\{checkOutEnabled \? CHECK_OUT_TONE : undefined\}[\s\S]*?<\/Button>/);

  assert.ok(checkInButton, "check-in button should be rendered");
  assert.ok(checkOutButton, "check-out button should be rendered");
  assert.match(checkInButton[0], /disabled=\{!checkInEnabled\}/);
  assert.match(checkOutButton[0], /disabled=\{!checkOutEnabled\}/);
});

test("filled colors track clickability, so no disabled button looks active", () => {
  // The gates are computed once and reused by both the disabled flag and the styling.
  assert.match(actions, /const checkInEnabled = !loading && !dayComplete && !hasCheckedIn && !!employeeCode;/);
  assert.match(actions, /const checkOutEnabled = !loading && canCheckOut;/);

  // A disabled Check In must fall back to the neutral outline, never the primary fill.
  assert.doesNotMatch(actions, /variant=\{canCheckOut \? "outline" : "default"\}/);
  assert.equal(actions.match(/variant="default"/g), null);
});

test("Check In keeps the primary blue while Check Out uses a soft red surface", () => {
  // Check Out is an outline button tinted with the destructive token at low opacity, not a solid fill.
  const tone = actions.match(/const CHECK_OUT_TONE = "([^"]+)";/);
  assert.ok(tone, "CHECK_OUT_TONE should be defined");
  assert.match(tone[1], /bg-destructive\/10/);
  assert.match(tone[1], /text-destructive/);
  assert.match(tone[1], /border-destructive\/30/);
  assert.doesNotMatch(tone[1], /\bbg-destructive\b(?!\/)/);
});

test("both buttons stay usable before any punch, because either one may come first", () => {
  // An outside checkout no longer requires a check-in, so an available checkout
  // must not disable Check In. Only a real punch, or a finished day, does.
  assert.match(actions, /const hasCheckedIn = !!checkoutContext\?\.clockIn \|\| !!checkOutRecord;/);
  assert.doesNotMatch(actions, /const checkInEnabled = !loading && !canCheckOut/);
});

test("the page no longer passes the removed separateMobileButtons prop", () => {
  const page = readFrontend("src/features/working-outside/page.tsx");

  assert.match(page, /<WorkingOutsideCheckInActions/);
  assert.doesNotMatch(page, /separateMobileButtons/);
});
