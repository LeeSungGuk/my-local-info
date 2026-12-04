import assert from "node:assert/strict";
import test from "node:test";
import { getPreviousDay, PREVIOUS_PRIVACY_POLICY, PRIVACY_POLICY_EFFECTIVE_DATE } from "./privacy-policy.ts";

test("previous privacy policy ends the day before the current policy takes effect", () => {
  assert.equal(PREVIOUS_PRIVACY_POLICY.endDate, getPreviousDay(PRIVACY_POLICY_EFFECTIVE_DATE));
  assert.ok(PREVIOUS_PRIVACY_POLICY.startDate < PREVIOUS_PRIVACY_POLICY.endDate);
});

test("getPreviousDay crosses month and year boundaries", () => {
  assert.equal(getPreviousDay("2026-12-04"), "2026-12-03");
  assert.equal(getPreviousDay("2026-03-01"), "2026-02-28");
  assert.equal(getPreviousDay("2027-01-01"), "2026-12-31");
});
