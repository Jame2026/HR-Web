import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import enUi from "../src/i18n/local/en/ui.ts";
import kmUi from "../src/i18n/local/km/ui.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("Working Outside checkout modal explains that checkout completes today's workday", () => {
  const modal = readFrontend(
    "src/features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx",
  );
  assert.doesNotMatch(modal, /Daily attendance checkout is handled separately/);
  assert.match(modal, /This ends your outside session and completes your workday for today\./);
});

test("Working Outside page refreshes checkout context after table checkout", () => {
  const page = readFrontend("src/features/working-outside/page.tsx");
  const completeFn = page.match(/const handleCheckInOutComplete = async \(\) => \{[\s\S]*?\n  \};/);
  assert.ok(completeFn, "handleCheckInOutComplete should exist");
  assert.match(completeFn[0], /await loadData\(\);/);
});

test("Self-service attendance banners display completed state once clock_out is set", () => {
  const banner = readFrontend("src/features/self-service/components/ProfileBanner.tsx");
  const mobileHeader = readFrontend("src/features/self-service/components/MobileAttendanceHeader.tsx");
  const liveActions = readFrontend("src/features/self-service/components/checkin/LiveClockActions.tsx");
  const calcs = readFrontend("src/features/self-service/hooks/useCheckInCalculations.ts");

  assert.match(banner, /const isDayDone = Boolean\(todayAttendance\?\.clock_out\);/);
  assert.match(banner, /\$ui\("Shift Completed"\)/);
  assert.match(mobileHeader, /if \(isCheckedOut\) actionLabel = tx\("Completed"\);/);
  assert.match(mobileHeader, /disabled=\{busy \|\| isCheckedOut\}/);
  assert.match(liveActions, /isCheckedOut[\s\S]*?\$ui\("Day Complete"\)/);
  assert.match(calcs, /const isCheckedOut = !!todayRecord\?\.clock_out;/);
});

test("Updated Working Outside checkout copy has both EN and KM translations", () => {
  const key = "ui.This ends your outside session and completes your workday for today.";
  assert.ok(enUi[key], "Missing EN translation for checkout completion copy");
  assert.ok(kmUi[key], "Missing KM translation for checkout completion copy");
});
