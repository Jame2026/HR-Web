import assert from "node:assert/strict";
import test from "node:test";
import {
  composeReason,
  canCompleteStep,
  validateReason,
} from "../src/features/working-outside/shared/checkInFlow.ts";

const location = { lat: 11.5564, lng: 104.9282, accuracy: 12, address: null };

test("composeReason joins the activity chip and detail with an en dash", () => {
  assert.equal(composeReason("Client meeting", "spoke to the site manager"), "Client meeting – spoke to the site manager");
  assert.equal(composeReason("Site inspection", ""), "Site inspection");
  assert.equal(composeReason("", "Visited the warehouse to audit stock"), "Visited the warehouse to audit stock");
  assert.equal(composeReason("", "   "), "");
  // Whitespace inside both parts is collapsed so the stored note stays one line.
  assert.equal(composeReason(" Training ", "  new   hires  "), "Training – new hires");
});

test("a chip on its own satisfies the reason requirement", () => {
  assert.equal(validateReason(composeReason("Technical support", "")), null);
  assert.equal(validateReason(composeReason("", "Went to the bank")), null);
  assert.notEqual(validateReason(composeReason("", "")), null);
});

test("step gating accepts a tag-only reason on step 2", () => {
  const base = { location, attachment: null };
  assert.equal(canCompleteStep(2, { ...base, reason: composeReason("Client meeting", "") }), true);
  assert.equal(canCompleteStep(2, { ...base, reason: composeReason("", "") }), false);
});
