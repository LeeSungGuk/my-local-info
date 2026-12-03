import assert from "node:assert/strict";
import test from "node:test";
import { filterVisibleEvents, getTodayInSeoul, isVisibleEvent } from "./event-visibility.ts";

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
