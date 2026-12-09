import assert from "node:assert/strict";
import test from "node:test";

import {
  clockLabel,
  needsReasonAt,
  readReasonRequired,
} from "../src/features/self-service/reasonPrompt.ts";

/** The shape ApiClientError has when the server rejects a missing reason. */
function rejection(details, message = "Please enter a reason.") {
  return Object.assign(new Error(message), { statusCode: 422, status: 422, details });
}

test("a 422 late-reason rejection opens the late check-in modal", () => {
  const parsed = readReasonRequired(rejection({
    code: "LATE_REASON_REQUIRED", shiftStart: "08:00", minutesLate: 16, graceMinutes: 15,
  }));
  assert.ok(parsed);
  assert.equal(parsed.action, "late-in");
  assert.equal(parsed.details.minutesLate, 16);
  assert.equal(parsed.details.shiftStart, "08:00");
});

test("a 422 early-checkout rejection opens the early modal", () => {
  const parsed = readReasonRequired(rejection({
    code: "EARLY_CHECKOUT_REASON_REQUIRED", shiftEnd: "17:00", minutesEarly: 60,
  }));
  assert.ok(parsed);
  assert.equal(parsed.action, "early-out");
  assert.equal(parsed.details.minutesEarly, 60);
});

test("the server message is shown as written", () => {
  const message = "You are 16 minutes late for your 8:00 AM shift. Please enter a reason.";
  const parsed = readReasonRequired(rejection({ code: "LATE_REASON_REQUIRED", minutesLate: 16 }, message));
  assert.ok(parsed);
  assert.equal(parsed.message, message);
});

test("a 422 without a known code is not treated as a reason demand", () => {
  assert.equal(readReasonRequired(rejection({ code: "SOMETHING_ELSE" })), null);
  assert.equal(readReasonRequired(rejection(undefined)), null);
});

test("other statuses are left alone so real errors still surface", () => {
  // 409 double check-in, 400 validation, 500 server error
  for (const status of [400, 409, 500]) {
    const error = Object.assign(new Error("nope"), { statusCode: status, details: { code: "LATE_REASON_REQUIRED" } });
    assert.equal(readReasonRequired(error), null, `status ${status} must not open the modal`);
  }
  assert.equal(readReasonRequired(new Error("network")), null);
  assert.equal(readReasonRequired(null), null);
});

test("a 422 with no message still names the minutes", () => {
  const error = { statusCode: 422, details: { code: "EARLY_CHECKOUT_REASON_REQUIRED", minutesEarly: 45 } };
  const parsed = readReasonRequired(error);
  assert.ok(parsed);
  assert.match(parsed.message, /45 minutes/);
});

// The client estimate must agree with the server, which is the source of truth.
const at = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const eightToFive = { startTime: "08:00", endTime: "17:00", lateGraceMinutes: 15 };
const nineToSix = { startTime: "09:00", endTime: "18:00", lateGraceMinutes: 15 };

test("the client agrees with the server on the late boundary", () => {
  // 08:14 is inside grace; 08:15 is the first minute that needs a reason.
  assert.equal(needsReasonAt("in", eightToFive, at("08:14")), false);
  assert.equal(needsReasonAt("in", eightToFive, at("08:15")), true);
  assert.equal(needsReasonAt("in", eightToFive, at("08:16")), true);
});

test("the client agrees with the server that early has no grace", () => {
  // One minute before the end needs a reason; the end itself does not.
  assert.equal(needsReasonAt("out", eightToFive, at("16:59")), true);
  assert.equal(needsReasonAt("out", eightToFive, at("17:00")), false);
});

test("a 9:00 shift is measured from 9:00, not from a hardcoded 8:00", () => {
  assert.equal(needsReasonAt("in", nineToSix, at("09:14")), false);
  assert.equal(needsReasonAt("in", nineToSix, at("09:15")), true);
  assert.equal(needsReasonAt("out", nineToSix, at("17:59")), true);
  assert.equal(needsReasonAt("out", nineToSix, at("18:00")), false);
});

test("no shift end means no early demand", () => {
  assert.equal(needsReasonAt("out", { startTime: "08:00", endTime: null, lateGraceMinutes: 15 }, at("12:00")), false);
});

test("clock labels match the server wording", () => {
  assert.equal(clockLabel("08:00"), "8:00 AM");
  assert.equal(clockLabel("17:00"), "5:00 PM");
  assert.equal(clockLabel(null), "");
});
