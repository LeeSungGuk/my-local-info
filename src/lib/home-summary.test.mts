import assert from "node:assert/strict";
import test from "node:test";
import { selectTodayAndWeekDigest } from "./event-visibility.ts";
import { getHomeSummaryMetrics } from "./home-summary.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

function event(id: string, startDate: string, endDate: string, timeText: string) {
  return { id, title: id, category: "전시/미술", startDate, endDate, timeText, isFree: false } as SeoulEventSummary;
}

const events = [
  event("매일 여는 전시", "2026-12-01", "2027-01-31", "10:00~18:00"),
  event("월요일에 쉬는 전시", "2026-12-01", "2027-01-31", "10:00~18:00 / 매주 월요일 휴관"),
  event("1월 1일에 쉬는 전시", "2026-12-01", "2027-01-31", "10:00~18:00 / 1월 1일 휴관"),
  event("내일 시작", "2026-12-29", "2027-01-31", "10:00~18:00"),
];

test("the home count of today's events leaves out places closed today and matches the events page", () => {
  for (const [today, count] of [["2026-12-28", 2], ["2026-12-29", 4], ["2027-01-01", 3]] as const) {
    assert.equal(getHomeSummaryMetrics(events, [], today).ongoingEventsCount, count, today);
    assert.equal(selectTodayAndWeekDigest(events, today).openTodayCount, count, today);
  }
});
