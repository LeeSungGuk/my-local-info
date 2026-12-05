import assert from "node:assert/strict";
import test from "node:test";
import {
  GA_CROSS_BORDER_TRANSFER,
  getPreviousDay,
  PREVIOUS_PRIVACY_POLICY,
  PRIVACY_POLICY_EFFECTIVE_DATE,
} from "./privacy-policy.ts";

test("previous privacy policy ends the day before the current policy takes effect", () => {
  assert.equal(PREVIOUS_PRIVACY_POLICY.endDate, getPreviousDay(PRIVACY_POLICY_EFFECTIVE_DATE));
  assert.ok(PREVIOUS_PRIVACY_POLICY.startDate < PREVIOUS_PRIVACY_POLICY.endDate);
});

test("getPreviousDay crosses month and year boundaries", () => {
  assert.equal(getPreviousDay("2026-12-04"), "2026-12-03");
  assert.equal(getPreviousDay("2026-03-01"), "2026-02-28");
  assert.equal(getPreviousDay("2027-01-01"), "2026-12-31");
});

test("GA4 cross-border transfer discloses every item of PIPA Article 28-8(2)", () => {
  const covered = new Set(GA_CROSS_BORDER_TRANSFER.map((item) => item.article28_8Paragraph2Item));
  for (const item of [1, 2, 3, 4, 5] as const) {
    assert.ok(covered.has(item), `제28조의8 제2항 제${item}호 is missing`);
  }
});

test("GA4 cross-border transfer states its legal basis as Article 28-8(1)3(a)", () => {
  const basis = GA_CROSS_BORDER_TRANSFER.find((item) => item.label === "국외 이전의 근거");
  assert.match(basis?.value ?? "", /^개인정보 보호법 제28조의8 제1항 제3호 가목/);
});
