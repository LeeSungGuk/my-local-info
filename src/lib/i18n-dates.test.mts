import assert from "node:assert/strict";
import test from "node:test";
import { formatLocaleDateWithWeekday, formatLocaleEventPeriod } from "./i18n-dates.ts";
import { formatHubDate } from "./season-hubs.ts";
import { formatEventPeriod } from "./seoul-events.ts";

const PERIOD = { startDate: "2026-12-11", endDate: "2027-01-31" };

test("Korean dates stay exactly as the Korean pages show them", () => {
  assert.equal(formatLocaleDateWithWeekday("ko", "2026-12-11"), formatHubDate("2026-12-11"));
  assert.equal(formatLocaleDateWithWeekday("ko", "2026-12-11"), "2026년 12월 11일(금)");
  assert.equal(formatLocaleEventPeriod("ko", PERIOD, "unused"), formatEventPeriod(PERIOD));
  assert.equal(formatLocaleEventPeriod("ko", { startDate: "", endDate: "" }, "unused"), "일정 정보 없음");
});

test("foreign dates use each language's own calendar format with the weekday", () => {
  assert.equal(formatLocaleDateWithWeekday("en", "2026-12-11"), "Fri, Dec 11, 2026");
  assert.match(formatLocaleDateWithWeekday("ja", "2026-12-11"), /^2026年12月11日.*金/);
  assert.match(formatLocaleDateWithWeekday("zh-hans", "2026-12-11"), /^2026年12月11日.*五/);
  assert.match(formatLocaleDateWithWeekday("zh-hant", "2026-12-11"), /^2026年12月11日.*五/);
});

test("foreign event periods are a date range, a single date, or the translated no-schedule text", () => {
  // Intl은 범위 사이에 좁은 빈칸을 넣는다
  assert.equal(formatLocaleEventPeriod("en", PERIOD, "No schedule").replace(/\s+/g, " "), "Dec 11, 2026 – Jan 31, 2027");
  assert.equal(formatLocaleEventPeriod("en", { startDate: "2026-12-11", endDate: "2026-12-11" }, "No schedule"), "Dec 11, 2026");
  assert.equal(formatLocaleEventPeriod("en", { startDate: "2026-12-11", endDate: "" }, "No schedule"), "Dec 11, 2026");
  assert.equal(formatLocaleEventPeriod("en", { startDate: "", endDate: "" }, "No schedule"), "No schedule");
  assert.doesNotMatch(formatLocaleEventPeriod("ja", PERIOD, "-"), /[\uAC00-\uD7A3]/);
});

test("a date that is not YYYY-MM-DD is shown as written instead of a wrong date", () => {
  assert.equal(formatLocaleDateWithWeekday("en", "2026.12.11"), "2026.12.11");
  assert.equal(formatLocaleEventPeriod("en", { startDate: "2026.12.11", endDate: "" }, "-"), "2026.12.11");
});
