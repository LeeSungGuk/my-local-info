import assert from "node:assert/strict";
import test from "node:test";
import { filterVisibleEvents, getTodayInSeoul, isVisibleEvent, sortEventsForListing } from "./event-visibility.ts";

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
