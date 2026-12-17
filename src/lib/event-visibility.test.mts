import assert from "node:assert/strict";
import test from "node:test";
import {
  filterVisibleEvents,
  getTodayInSeoul,
  isOngoingEvent,
  isVisibleEvent,
  selectTodayAndWeekDigest,
  sortEventsForListing,
} from "./event-visibility.ts";

test("getTodayInSeoul switches dates at midnight in Seoul, not UTC", () => {
  assert.equal(getTodayInSeoul(new Date("2026-12-02T14:59:59.999Z")), "2026-12-02");
  assert.equal(getTodayInSeoul(new Date("2026-12-02T15:00:00.000Z")), "2026-12-03");
  assert.equal(getTodayInSeoul(new Date("2026-12-31T15:00:00.000Z")), "2027-01-01");
});

test("an event stays visible through its end date and is hidden the next day", () => {
  const event = { startDate: "2026-11-20", endDate: "2026-12-02" };

  assert.equal(isVisibleEvent(event, getTodayInSeoul(new Date("2026-12-02T14:59:59.999Z"))), true);
  assert.equal(isVisibleEvent(event, getTodayInSeoul(new Date("2026-12-02T15:00:00.000Z"))), false);
});

test("an event without an end date uses its start date", () => {
  assert.equal(isVisibleEvent({ startDate: "2026-12-03", endDate: "" }, "2026-12-03"), true);
  assert.equal(isVisibleEvent({ startDate: "2026-12-02", endDate: "" }, "2026-12-03"), false);
});

test("an event without any date is never visible", () => {
  assert.equal(isVisibleEvent({ startDate: "", endDate: "" }, "2026-12-03"), false);
});

test("filterVisibleEvents keeps only events that have not ended", () => {
  const events = [
    { id: "ended", startDate: "2026-11-01", endDate: "2026-12-02" },
    { id: "ends-today", startDate: "2026-11-01", endDate: "2026-12-03" },
    { id: "upcoming", startDate: "2026-12-10", endDate: "" },
  ];

  assert.deepEqual(
    filterVisibleEvents(events, "2026-12-03").map((event) => event.id),
    ["ends-today", "upcoming"],
  );
});

test("sortEventsForListing puts new events first, then ongoing ones by nearest end date, then later ones", () => {
  const today = "2026-12-12";
  const events = [
    { title: "8일째 시작", startDate: "2026-12-19", endDate: "2026-12-19" },
    { title: "몇 달 전에 시작한 긴 전시", startDate: "2026-09-01", endDate: "2027-03-01" },
    { title: "어제 시작", startDate: "2026-12-11", endDate: "2027-02-22" },
    { title: "7일째 시작", startDate: "2026-12-18", endDate: "2026-12-18" },
    { title: "오늘 끝남", startDate: "2026-11-01", endDate: "2026-12-12" },
    { title: "내일 시작", startDate: "2026-12-13", endDate: "2026-12-31" },
    { title: "오늘 시작", startDate: "2026-12-12", endDate: "2026-12-20" },
    { title: "오늘 하루", startDate: "2026-12-12", endDate: "2026-12-12" },
    { title: "다음 달 시작", startDate: "2027-01-05", endDate: "2027-01-05" },
  ];

  assert.deepEqual(
    sortEventsForListing(events, today).map((event) => event.title),
    [
      "오늘 하루",
      "오늘 시작",
      "내일 시작",
      "7일째 시작",
      "오늘 끝남",
      "어제 시작",
      "몇 달 전에 시작한 긴 전시",
      "8일째 시작",
      "다음 달 시작",
    ],
  );
});

test("sortEventsForListing breaks ties by end date, district, then title", () => {
  const events = [
    { title: "나", district: "중구", startDate: "2026-12-14", endDate: "2026-12-20" },
    { title: "가", district: "중구", startDate: "2026-12-14", endDate: "2026-12-20" },
    { title: "다", district: "강남구", startDate: "2026-12-14", endDate: "2026-12-20" },
    { title: "라", district: "강남구", startDate: "2026-12-14", endDate: "2026-12-15" },
  ];

  assert.deepEqual(
    sortEventsForListing(events, "2026-12-12").map((event) => event.title),
    ["라", "다", "가", "나"],
  );
});

test("sortEventsForListing keeps the given order for same-date events when byName is off", () => {
  // 외국어판은 한국어 제목 순으로 넘긴 목록을 번역된 제목으로 다시 섞지 않는다.
  const events = [
    { title: "Zoo", district: "중구", startDate: "2026-12-14", endDate: "2026-12-20" },
    { title: "Art", district: "강남구", startDate: "2026-12-14", endDate: "2026-12-20" },
    { title: "Early", district: "중구", startDate: "2026-12-14", endDate: "2026-12-15" },
  ];

  assert.deepEqual(
    sortEventsForListing(events, "2026-12-12", { byName: false }).map((event) => event.title),
    ["Early", "Zoo", "Art"],
  );
});

test("sortEventsForListing counts the upcoming week across a month boundary", () => {
  const events = [
    { title: "1월 7일 시작", startDate: "2027-01-07", endDate: "2027-01-07" },
    { title: "진행 중", startDate: "2026-12-01", endDate: "2027-01-31" },
    { title: "1월 6일 시작", startDate: "2027-01-06", endDate: "2027-01-06" },
  ];

  assert.deepEqual(
    sortEventsForListing(events, "2026-12-31").map((event) => event.title),
    ["1월 6일 시작", "진행 중", "1월 7일 시작"],
  );
});

const digestEvents = [
  { title: "몇 달 전에 시작한 긴 전시", startDate: "2026-09-01", endDate: "2027-03-01" },
  { title: "어제 끝남", startDate: "2026-11-01", endDate: "2026-12-09" },
  { title: "오늘 하루", startDate: "2026-12-10", endDate: "2026-12-10" },
  { title: "오늘 끝남", startDate: "2026-11-20", endDate: "2026-12-10" },
  { title: "내일 시작", startDate: "2026-12-11", endDate: "2026-12-11" },
  { title: "토요일 시작", startDate: "2026-12-12", endDate: "2026-12-20" },
  { title: "일요일 시작", startDate: "2026-12-13", endDate: "2026-12-13" },
  { title: "다음 주 월요일 시작", startDate: "2026-12-14", endDate: "2026-12-14" },
  { title: "날짜 없음", startDate: "", endDate: "" },
];

function digestTitles(today: string) {
  const digest = selectTodayAndWeekDigest(digestEvents, today);
  return {
    openTodayCount: digest.openTodayCount,
    startsThisWeekCount: digest.startsThisWeekCount,
    highlights: digest.highlights.map(({ event, group }) => `${group}:${event.title}`),
  };
}

test("'오늘 열리는 행사' counts events whose start date <= today <= end date, the same set as '오늘 진행 중'", () => {
  const today = "2026-12-10";
  const digest = selectTodayAndWeekDigest(digestEvents, today);

  assert.equal(digest.openTodayCount, 3);
  assert.equal(digest.openTodayCount, digestEvents.filter((event) => isOngoingEvent(event, today)).length);
});

test("'이번 주 새로 시작' counts events starting from tomorrow through Sunday, and highlights follow listing order", () => {
  assert.deepEqual(digestTitles("2026-12-10"), {
    openTodayCount: 3,
    startsThisWeekCount: 3,
    highlights: ["startsToday:오늘 하루", "startsThisWeek:내일 시작", "startsThisWeek:토요일 시작", "startsThisWeek:일요일 시작"],
  });
});

test("a Saturday build counts only Sunday as the rest of this week", () => {
  assert.deepEqual(digestTitles("2026-12-12"), {
    openTodayCount: 2,
    startsThisWeekCount: 1,
    highlights: ["startsToday:토요일 시작", "startsThisWeek:일요일 시작", "ongoing:몇 달 전에 시작한 긴 전시"],
  });
});

test("a Sunday build has no rest of the week and shows only events open today", () => {
  assert.deepEqual(digestTitles("2026-12-13"), {
    openTodayCount: 3,
    startsThisWeekCount: null,
    highlights: ["startsToday:일요일 시작", "ongoing:토요일 시작", "ongoing:몇 달 전에 시작한 긴 전시"],
  });
});

test("an empty event list gives an empty digest", () => {
  assert.deepEqual(selectTodayAndWeekDigest([], "2026-12-10"), {
    today: "2026-12-10",
    openTodayCount: 0,
    startsThisWeekCount: 0,
    highlights: [],
  });
});
