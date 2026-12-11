import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

const appIcon = readFrontend("src/shared/components/ui/app-icon.tsx");
const actions = readFrontend("src/features/working-outside/components/WorkingOutsideCheckInActions.tsx");

function mappedArtworkKeys() {
  return new Set([...appIcon.matchAll(/'ri-[a-z0-9-]+':/g)].map((match) => match[0].slice(1, -2)));
}

test("every icon name used by the Working Outside action buttons resolves to artwork", () => {
  const mapped = mappedArtworkKeys();
  const used = new Set([...actions.matchAll(/ri-[a-z0-9-]+/g)].map((match) => match[0]));

  assert.ok(used.size > 0, "the action buttons should render icons");
  for (const name of used) {
    assert.ok(mapped.has(name), `${name} has no AppIcon artwork entry, so it would render the fallback grid icon`);
  }
});

test("check-out uses its own artwork instead of the fallback", () => {
  const mapped = mappedArtworkKeys();
  const fallbackKey = "ri-apps-2-line";

  assert.ok(mapped.has("ri-login-box-line"), "check-in artwork should stay mapped");
  assert.ok(mapped.has("ri-logout-box-line"), "check-out artwork must be mapped");
  assert.notEqual(
    appIcon.match(/'ri-logout-box-line':\s*(\w+)/)?.[1],
    fallbackKey,
    "check-out must not fall back to the apps grid icon",
  );
});
