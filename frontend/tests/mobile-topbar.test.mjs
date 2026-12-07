import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("TopBar renders sticky compact 56px mobile header with 32px logo, 16px/600 title, 4px control gap, and #eef0f3 border", () => {
  const topBar = readFrontend("src/components/layout/TopBar.tsx");

  assert.match(topBar, /sticky\s+top-0/);
  assert.match(topBar, /paddingTop:\s*"env\(safe-area-inset-top,\s*0px\)"/);
  assert.match(topBar, /border-b\s+border-\[#eef0f3\]/);
  assert.match(topBar, /\bh-14\b[^\n>]*\bpx-4\b[^\n>]*\bpy-0\b/);
  assert.match(topBar, /\bsize-8\b/);
  assert.match(topBar, /text-\[16px\]\s+font-semibold/);
  assert.match(topBar, /topbar-controls[^\n>]*\bgap-1\b\s+md:gap-4/);
});

test("mobile-topbar.css, NotificationDropdown, and GlobalSearch enforce compact mobile sizing", () => {
  const css = readFrontend("src/styles/mobile-topbar.css");
  const notif = readFrontend("src/components/layout/topbar/NotificationDropdown.tsx");
  const search = readFrontend("src/components/layout/topbar/GlobalSearch.tsx");

  assert.match(css, /#topbar-search-btn[\s\S]*#topbar-notif-btn[\s\S]*#topbar-profile-btn[\s\S]*width:\s*40px;[\s\S]*height:\s*40px;/);
  assert.match(css, /#topbar-search-btn > span[\s\S]*#topbar-notif-btn > span:first-child[\s\S]*width:\s*22px;[\s\S]*height:\s*22px;/);
  assert.match(css, /#topbar-profile-btn > img,[\s\S]*#topbar-profile-btn > div[\s\S]*width:\s*32px;[\s\S]*height:\s*32px;/);
  assert.doesNotMatch(css, /margin-left:\s*4px/);

  assert.match(notif, /\bw-4\s+h-4\b/);
  assert.match(search, /top-\[calc\(3\.5rem\+0\.25rem\+env\(safe-area-inset-top,0px\)\)\]/);
});
