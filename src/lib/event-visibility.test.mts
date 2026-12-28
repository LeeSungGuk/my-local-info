import assert from "node:assert/strict";
import test from "node:test";
import { isOpenOnDate } from "./event-open-days.ts";
import {
  filterVisibleEvents,
  getTodayInSeoul,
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

interface DigestTestEvent {
  title: string;
  startDate: string;
  endDate: string;
  timeText: string;
  category: string;
}

function digestEvent(title: string, startDate: string, endDate: string, overrides: Partial<DigestTestEvent> = {}): DigestTestEvent {
  return { title, startDate, endDate, timeText: "10:00~18:00", category: "전시/미술", ...overrides };
}

function summarizeDigest(events: DigestTestEvent[], today: string) {
  const digest = selectTodayAndWeekDigest(events, today);
  return {
    openTodayCount: digest.openTodayCount,
    startsThisWeekCount: digest.startsThisWeekCount,
    highlights: digest.highlights.map(({ event, group }) => `${group}:${event.title}`),
  };
}

// 2026-12-10은 목요일, 그 주 일요일은 12-13이다.
const digestEvents = [
  digestEvent("몇 달 전에 시작한 긴 전시", "2026-09-01", "2027-03-01"),
  digestEvent("어제 끝남", "2026-11-01", "2026-12-09"),
  digestEvent("오늘 하루", "2026-12-10", "2026-12-10"),
  digestEvent("오늘 끝남", "2026-11-20", "2026-12-10"),
  digestEvent("내일 시작", "2026-12-11", "2026-12-11"),
  digestEvent("토요일 시작", "2026-12-12", "2026-12-20"),
  digestEvent("일요일 시작", "2026-12-13", "2026-12-13"),
  digestEvent("다음 주 월요일 시작", "2026-12-14", "2026-12-14"),
  digestEvent("날짜 없음", "", ""),
];

// 2026-12-14는 월요일, 그 주 일요일은 12-20이다.
const mondayEvents = [
  digestEvent("긴 전시", "2026-10-01", "2027-02-28"),
  digestEvent("월요일에 쉬는 전시", "2026-12-01", "2026-12-20", { timeText: "10:00~18:00 (매주 월요일 휴관)" }),
  digestEvent("수요일에만 하는 공연", "2026-12-02", "2026-12-16", { timeText: "매주 수요일 19:00" }),
  digestEvent("이번 주 끝나는 전시", "2026-12-01", "2026-12-20"),
];

test("events whose hours say they are closed on Monday are not counted or picked on a Monday", () => {
  assert.deepEqual(summarizeDigest(mondayEvents, "2026-12-14"), {
    openTodayCount: 2,
    startsThisWeekCount: 0,
    highlights: ["ongoing:이번 주 끝나는 전시"],
  });
});

test("the same events count again on a Wednesday, when they are open", () => {
  assert.deepEqual(summarizeDigest(mondayEvents, "2026-12-16"), {
    openTodayCount: 4,
    startsThisWeekCount: 0,
    highlights: ["ongoing:수요일에만 하는 공연", "ongoing:월요일에 쉬는 전시", "ongoing:이번 주 끝나는 전시"],
  });
});

test("'오늘 열리는 행사' counts the events that isOpenOnDate says are open, the same set as ?view=ongoing", () => {
  const today = "2026-12-14";
  const openTitles = mondayEvents.filter((event) => isOpenOnDate(event, today)).map((event) => event.title);

  assert.deepEqual(openTitles, ["긴 전시", "이번 주 끝나는 전시"]);
  assert.equal(selectTodayAndWeekDigest(mondayEvents, today).openTodayCount, openTitles.length);
});

test("an event that starts today but is closed today is not counted or picked", () => {
  const events = [digestEvent("월요일에 시작하는 수요 공연", "2026-12-14", "2026-12-30", { timeText: "매주 수요일 19:00" })];

  assert.deepEqual(summarizeDigest(events, "2026-12-14"), { openTodayCount: 0, startsThisWeekCount: 0, highlights: [] });
});

test("classes and uncategorized events are counted but not picked", () => {
  const events = [
    digestEvent("오늘 강좌", "2026-12-14", "2026-12-14", { category: "교육/체험" }),
    digestEvent("진행 중 기타", "2026-12-01", "2026-12-18", { category: "기타" }),
    digestEvent("내일 강좌", "2026-12-15", "2026-12-15", { category: "교육/체험" }),
    digestEvent("오늘 공연", "2026-12-14", "2026-12-14", { category: "콘서트" }),
  ];

  assert.deepEqual(summarizeDigest(events, "2026-12-14"), {
    openTodayCount: 3,
    startsThisWeekCount: 1,
    highlights: ["startsToday:오늘 공연"],
  });
});

test("a day with open events but nothing to pick keeps its count", () => {
  const events = [
    digestEvent("긴 전시", "2026-10-01", "2027-02-28"),
    digestEvent("오늘 강좌", "2026-12-14", "2026-12-14", { category: "교육/체험" }),
  ];

  assert.deepEqual(summarizeDigest(events, "2026-12-14"), { openTodayCount: 2, startsThisWeekCount: 0, highlights: [] });
});

test("picks go today's starts, then ongoing events ending this week, then later starts, up to 6 with no event twice", () => {
  const events = [
    digestEvent("금요일 시작", "2026-12-18", "2026-12-18"),
    digestEvent("화요일 시작", "2026-12-15", "2026-12-15"),
    digestEvent("일요일에 끝남", "2026-12-01", "2026-12-20"),
    digestEvent("오늘 끝남", "2026-12-01", "2026-12-14"),
    digestEvent("다음 주 월요일에 끝남", "2026-12-01", "2026-12-21"),
    digestEvent("오늘 시작해 내년까지", "2026-12-14", "2027-01-31"),
    digestEvent("오늘 하루", "2026-12-14", "2026-12-14"),
    digestEvent("수요일 시작", "2026-12-16", "2026-12-16"),
  ];

  assert.deepEqual(summarizeDigest(events, "2026-12-14"), {
    openTodayCount: 5,
    startsThisWeekCount: 3,
    highlights: [
      "startsToday:오늘 하루",
      "startsToday:오늘 시작해 내년까지",
      "ongoing:오늘 끝남",
      "ongoing:일요일에 끝남",
      "startsThisWeek:화요일 시작",
      "startsThisWeek:수요일 시작",
    ],
  });
});

test("fewer than 6 picks are shown as they are, without filling in long-running events", () => {
  assert.deepEqual(summarizeDigest(digestEvents, "2026-12-10"), {
    openTodayCount: 3,
    startsThisWeekCount: 3,
    highlights: [
      "startsToday:오늘 하루",
      "ongoing:오늘 끝남",
      "startsThisWeek:내일 시작",
      "startsThisWeek:토요일 시작",
      "startsThisWeek:일요일 시작",
    ],
  });
});

test("a Saturday build counts only Sunday as the rest of this week", () => {
  assert.deepEqual(summarizeDigest(digestEvents, "2026-12-12"), {
    openTodayCount: 2,
    startsThisWeekCount: 1,
    highlights: ["startsToday:토요일 시작", "startsThisWeek:일요일 시작"],
  });
});

test("a Sunday build has no rest of the week and picks only events open today", () => {
  const events = [...digestEvents, digestEvent("오늘 끝나는 전시", "2026-12-01", "2026-12-13")];

  assert.deepEqual(summarizeDigest(events, "2026-12-13"), {
    openTodayCount: 4,
    startsThisWeekCount: null,
    highlights: ["startsToday:일요일 시작", "ongoing:오늘 끝나는 전시"],
  });
});

test("an overnight event is picked on the evening it starts and only counted on the morning it has ended", () => {
  const events = [
    digestEvent("밤샘 행사", "2026-12-31", "2027-01-01", {
      timeText: "2026.12.31.(목) 23:15 ~ 2027.1.1.(금) 00:25",
      category: "축제-시민화합",
    }),
    digestEvent("낮 전시", "2026-12-20", "2027-01-01"),
  ];

  assert.deepEqual(summarizeDigest(events, "2026-12-31"), {
    openTodayCount: 2,
    startsThisWeekCount: 0,
    highlights: ["startsToday:밤샘 행사", "ongoing:낮 전시"],
  });
  assert.deepEqual(summarizeDigest(events, "2027-01-01"), {
    openTodayCount: 2,
    startsThisWeekCount: 0,
    highlights: ["ongoing:낮 전시"],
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
