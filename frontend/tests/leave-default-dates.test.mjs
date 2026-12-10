import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

const formFiles = [
  "src/features/leave-holidays/leave/page.tsx",
  "src/features/leave-holidays/leave/hooks/useLeaveMutations.ts",
  "src/features/self-service/components/LeaveTab.tsx",
  "src/features/self-service/hooks/useSelfServiceLeave.ts",
  "src/features/self-service/hooks/leave/useSelfServiceLeaveMutations.ts",
];

test("the leave form opens with both dates already set to today", () => {
  const constants = readFrontend("src/features/leave-holidays/leave/constants.ts");

  // Seeded from the company timezone helper, not the device clock.
  assert.match(constants, /import \{[^}]*todayYMD[^}]*\} from "@\/lib\/date"/);
  assert.match(constants, /createInitialLeaveForm\s*=\s*\(today: string = todayYMD\(\)\)/);
  assert.match(constants, /start_date: seed,/);
  assert.match(constants, /end_date: seed,/);

  // A constant would freeze the date at page load and go stale across midnight.
  assert.doesNotMatch(constants, /INITIAL_LEAVE_FORM/);
});

test("every leave form open path goes through the factory", () => {
  for (const file of formFiles) {
    const source = readFrontend(file);
    assert.match(source, /createInitialLeaveForm/, `${file} must seed the form from the factory`);
  }

  const page = readFrontend("src/features/leave-holidays/leave/page.tsx");
  // Each opener that resets the form must get today's range. Matched by name so
  // removing an unrelated dead handler cannot break this assertion.
  const openers = ["onBack", "onRequestLeaveSelf", "onRequestLeaveFor", "onDirectCreate"];
  for (const opener of openers) {
    assert.match(page, new RegExp(`${opener}=`), `page.tsx must still define ${opener}`);
  }
  for (const opener of ["onRequestLeaveSelf", "onRequestLeaveFor", "onDirectCreate"]) {
    assert.match(
      page,
      new RegExp(`${opener}=[\\s\\S]{0,240}createInitialLeaveForm\\(\\)`),
      `${opener} must seed dates from the factory`,
    );
  }
  assert.match(page, /onBack=\{\(\) => \{[\s\S]{0,240}createInitialLeaveForm\(\)/);
});

test("nothing still imports the removed INITIAL_LEAVE_FORM constant", () => {
  const barrel = readFrontend("src/features/leave-holidays/index.ts");
  assert.match(barrel, /export \{ createInitialLeaveForm \} from "\.\/leave\/constants"/);
  assert.doesNotMatch(barrel, /INITIAL_LEAVE_FORM/);

  for (const file of formFiles) {
    assert.doesNotMatch(readFrontend(file), /INITIAL_LEAVE_FORM/, `${file} still references the old constant`);
  }
});

test("moving the start date past a prefilled end date keeps the range valid", () => {
  const fields = readFrontend("src/features/leave-holidays/leave/components/form/LeaveDateRangeFields.tsx");

  // Without this the end date could stay before the start, blocking submit.
  assert.match(fields, /if \(newStart && \(!nextEnd \|\| nextEnd < newStart\)\) nextEnd = newStart;/);
});
