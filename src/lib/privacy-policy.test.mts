import assert from "node:assert/strict";
import test from "node:test";
import {
  GA_CROSS_BORDER_TRANSFER,
  GA_DATA_SHARING_NOTICE,
  GA_PROCESSING_ENTRUSTMENT,
  GA_RETENTION,
  GA_SETTINGS,
  GA_TRUSTEE,
  PRIVACY_OFFICER_NAME,
  getPreviousDay,
  PREVIOUS_PRIVACY_POLICY,
  PRIVACY_POLICY_EFFECTIVE_DATE,
  PRIVACY_TRANSLATION_NOTICES,
} from "./privacy-policy.ts";
import { FOREIGN_LOCALES } from "./i18n-locales.ts";

const PLACEHOLDER = /확인 후 기재|TODO|미정|확인 필요/;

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
      (item) => item.article26Paragraph2Item === required && !PLACEHOLDER.test(item.value),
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

test("GA4 cross-border transfer has no blank item", () => {
  for (const item of GA_CROSS_BORDER_TRANSFER) {
    assert.doesNotMatch(item.value, PLACEHOLDER, `${item.label} is blank`);
  }
  const retention = GA_CROSS_BORDER_TRANSFER.find((item) => item.label === "보유·이용 기간");
  assert.equal(retention?.value, GA_RETENTION);
});

test("GA4 retention states the property's 14-month user and 2-month event retention", () => {
  assert.equal(GA_SETTINGS.userDataRetentionMonths, 14);
  assert.equal(GA_SETTINGS.eventDataRetentionMonths, 2);
  assert.match(GA_RETENTION, /사용자 단위 정보는 14개월/);
  assert.match(GA_RETENTION, /이벤트 단위 정보는 2개월/);
  assert.match(GA_RETENTION, /다시 방문하면 .*다시 시작/);
  assert.match(GA_RETENTION, /표준 집계 보고서\)는 이 보관 기간과 관계없이 남습니다/);
});

test("GA4 data sharing notice names the disabled 'Google 제품 및 서비스' setting", () => {
  assert.match(GA_DATA_SHARING_NOTICE, /“Google 제품 및 서비스”\)은 끄고 있습니다/);
});

test("entrustment document cites the accepted Google Ads Data Processing Terms and date", () => {
  const document = GA_PROCESSING_ENTRUSTMENT.find((item) => item.label === "위탁 문서");
  assert.match(document?.value ?? "", /^2024-12-18에 /);
  assert.match(document?.link?.label ?? "", /Google Ads Data Processing Terms/);
});

test("entrustment links point to official Google pages over https", () => {
  const links = GA_PROCESSING_ENTRUSTMENT.flatMap((item) => (item.link ? [item.link] : []));
  assert.deepEqual(
    links.map((link) => link.href),
    [GA_SETTINGS.subprocessors.href, GA_SETTINGS.dataProcessingTerms.href],
  );
  for (const link of links) {
    const url = new URL(link.href);
    assert.equal(url.protocol, "https:");
    assert.equal(url.hostname, "business.safety.google");
  }
});

test("entrustment has no blank item", () => {
  for (const item of GA_PROCESSING_ENTRUSTMENT) {
    assert.doesNotMatch(item.value, PLACEHOLDER, `${item.label} is blank`);
  }
});

test("current policy takes effect on 2026-12-05 and the previous one ends on 2026-12-04", () => {
  assert.equal(PRIVACY_POLICY_EFFECTIVE_DATE, "2026-12-05");
  assert.equal(PREVIOUS_PRIVACY_POLICY.startDate, "2026-04-14");
  assert.equal(PREVIOUS_PRIVACY_POLICY.endDate, "2026-12-04");
});

test("privacy officer name is filled in", () => {
  assert.equal(PRIVACY_OFFICER_NAME, "이성국");
  assert.doesNotMatch(PRIVACY_OFFICER_NAME, PLACEHOLDER);
});

test("every foreign privacy page has a fixed notice that the Korean version prevails, with no Korean text", () => {
  assert.deepEqual(Object.keys(PRIVACY_TRANSLATION_NOTICES).sort(), FOREIGN_LOCALES.map((locale) => locale.code).sort());
  for (const [code, notice] of Object.entries(PRIVACY_TRANSLATION_NOTICES)) {
    assert.ok(notice.text.trim() && notice.link.trim(), code);
    assert.doesNotMatch(`${notice.text}${notice.link}`, /[\uAC00-\uD7A3]/, code);
  }
  assert.match(PRIVACY_TRANSLATION_NOTICES.en.text, /Korean version prevails/);
});
