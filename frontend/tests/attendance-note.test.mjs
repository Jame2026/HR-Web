import assert from "node:assert/strict";
import test from "node:test";
import { parseAttendanceNote } from "../src/features/self-service/components/attendance/attendanceNote.ts";

test("never renders a stray bracket from the backend audit trail", () => {
  // The reported bug: a late record whose notes only held the split-day trail
  // used to show "Late reason: [" because the marker kept its opening bracket.
  assert.equal(parseAttendanceNote("[Outside session 42] Check-in 09:12", true), null);
  assert.equal(parseAttendanceNote("Late check-in reason: \n[Outside session 42] Check-in 09:12", true), null);
  assert.equal(
    parseAttendanceNote("[Outside session 42] Check-in 09:12\n[Work location] Office + Outside", true),
    null,
  );
  assert.equal(
    parseAttendanceNote("[Checkout location] Outside\n[Outside session 7] Check-out 17:40", true),
    null,
  );
});

test("keeps the reason an employee typed", () => {
  assert.deepEqual(parseAttendanceNote("Late check-in reason: testing", true), {
    late: "testing",
    early: null,
    outside: null,
    note: null,
  });
  assert.deepEqual(
    parseAttendanceNote("[Outside session 42] Check-in 09:12\nLate check-in reason: testing", true),
    { late: "testing", early: null, outside: null, note: null },
  );
  assert.deepEqual(
    parseAttendanceNote("Early checkout reason: school run", false),
    { late: null, early: "school run", outside: null, note: null },
  );
  assert.deepEqual(
    parseAttendanceNote("Outside checkout reason: field visit", false),
    { late: null, early: null, outside: null, note: "field visit" },
  );
});

test("drops a written reason that the backend left empty", () => {
  // A trailing "Late check-in reason: " with nothing after the colon.
  assert.equal(parseAttendanceNote("Late check-in reason: ", true), null);
  assert.equal(parseAttendanceNote("", true), null);
  assert.equal(parseAttendanceNote(null, true), null);
});

test("keeps a trailing reason and strips the audit markers around it", () => {
  assert.deepEqual(
    parseAttendanceNote("Late check-in reason: traffic on Route 5 outside work", true),
    { late: "traffic on Route 5", early: null, outside: null, note: null },
  );
});

// Until migration 20261209110000 runs, the backend preserves a late reason in
// `notes` instead of the dedicated column. The history row must still show it.

test("a late reason appended after an audit line still reads back", () => {
  const parts = parseAttendanceNote("Auto checkout at 17:05\nLate check-in reason: School run", true);
  assert.ok(parts);
  assert.equal(parts.late, "School run");
});

test("a Khmer late reason survives the notes fallback intact", () => {
  const reason = "ចរាចរណ៍ជាប់ស្ទះនៅផ្លូវជាតិលេខ៤";
  const parts = parseAttendanceNote(`Late check-in reason: ${reason}`, true);
  assert.ok(parts);
  assert.equal(parts.late, reason);
});

test("the dedicated column still wins over the note copy", () => {
  const parts = parseAttendanceNote("Late check-in reason: old text", true, {
    lateReason: "edited by HR",
  });
  assert.ok(parts);
  assert.equal(parts.late, "edited by HR");
});

test("the Working Outside reason fills an audit-only note and yields to typed copy", () => {
  // A split-day check-in writes only the audit trail to the attendance notes;
  // the reason lives on the Working Outside session, passed in via outsideReason.
  assert.deepEqual(
    parseAttendanceNote("[Work location] Outside\n[Outside session abc] Check-in 16:20:01", true, {
      outsideReason: "Technical support",
    }),
    { late: null, early: null, outside: "Technical support", note: null },
  );
  const typed = parseAttendanceNote("Late check-in reason: traffic", true, {
    outsideReason: "Technical support",
  });
  assert.ok(typed);
  assert.equal(typed.late, "traffic");
  assert.equal(typed.outside, null);
});
