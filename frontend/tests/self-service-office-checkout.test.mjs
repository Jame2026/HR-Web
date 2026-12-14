import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const frontendSrc = path.resolve(import.meta.dirname, "..", "src");
const backendSrc = path.resolve(import.meta.dirname, "..", "..", "backend");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendSrc, relPath), "utf8");
}

function readBackend(relPath) {
  return fs.readFileSync(path.join(backendSrc, relPath), "utf8");
}

test("office check-out is allowed after outside work while office check-in still respects outside assignment", () => {
  const mutationsSrc = readFrontend("features/self-service/hooks/useCheckInMutations.ts");
  const clockActionsSrc = readFrontend("features/self-service/hooks/useClockInOutActions.ts");
  const liveClockSrc = readFrontend("features/self-service/components/checkin/LiveClockActions.tsx");

  assert.match(mutationsSrc, /if \(action !== "in" \|\| !todayOutsideWork\) return false;/);
  assert.doesNotMatch(mutationsSrc, /Please use Task Management to check in or out/);

  assert.doesNotMatch(clockActionsSrc, /Please check out via Task Management/);
  assert.match(clockActionsSrc, /closeOutsideSession\s*[:=]\s*true/);
  assert.match(clockActionsSrc, /refreshOutsideWork\?\.\(\)/);

  assert.match(liveClockSrc, /\{isCheckedIn && !isCheckedOut && \(/);
});

test("AttendanceDetailPage uses full-width layout on desktop instead of a narrow centered container", () => {
  const detailSrc = readFrontend("features/self-service/pages/AttendanceDetailPage.tsx");
  assert.doesNotMatch(detailSrc, /\bmax-w-3xl\b/);
  assert.match(detailSrc, /\bw-full space-y-4 sm:space-y-5\b/);
});

test("backend office check-out only blocks unstarted outside work during outside checkout flow", () => {
  const serviceSrc = readBackend("modules/attendance/services/self-attendance.service.ts");
  assert.match(
    serviceSrc,
    /async function finishCheckout[\s\S]*?if\s*\(outside\)\s*\{[\s\S]*?openOutsideWork\(employeeId, ctx\.date\)/,
  );
});
