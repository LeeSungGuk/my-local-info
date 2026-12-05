import assert from "node:assert/strict";
import test from "node:test";
import {
  GA_CROSS_BORDER_TRANSFER,
  GA_PROCESSING_ENTRUSTMENT,
  GA_TRUSTEE,
  PENDING_POLICY_VALUE,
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

test("GA4 processing entrustment discloses the trustee and the entrusted task (PIPA Article 26(2))", () => {
  for (const required of ["수탁자", "위탁하는 업무의 내용"] as const) {
    const filled = GA_PROCESSING_ENTRUSTMENT.filter(
      (item) => item.article26Paragraph2Item === required && item.value !== PENDING_POLICY_VALUE,
    );
    assert.ok(filled.length > 0, `제26조 제2항 ${required} is missing`);
  }
});

test("GA4 trustee is the same party that receives the cross-border transfer", () => {
  const trustee = GA_PROCESSING_ENTRUSTMENT.find((item) => item.label === "위탁받는 자(수탁자)");
  const recipient = GA_CROSS_BORDER_TRANSFER.find((item) => item.article28_8Paragraph2Item === 3);
  assert.ok(trustee?.value.startsWith(GA_TRUSTEE));
  assert.ok(recipient?.value.startsWith(GA_TRUSTEE));
});
