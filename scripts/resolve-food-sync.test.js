/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { decideFoodSync, getSeoulMonthKey, readLastFoodCollectedAt } = require("./resolve-food-sync.js");

const schedule = (lastCollectedAt, now) =>
  decideFoodSync({
    eventName: "schedule",
    lastCollectedAt: lastCollectedAt ? new Date(lastCollectedAt) : null,
    now: new Date(now),
  }).run;

test("uses the Seoul month, not the UTC month", () => {
  assert.equal(getSeoulMonthKey(new Date("2026-11-30T22:30:00Z")), "2026-12");
  assert.equal(getSeoulMonthKey(new Date("2026-11-30T14:59:59Z")), "2026-11");
});

test("collects on a scheduled run when this Seoul month has no successful collection", () => {
  assert.equal(schedule("2026-11-01T01:24:10Z", "2026-11-30T22:30:00Z"), true);
});

test("retries on the next day after a failed collection on the 1st", () => {
  assert.equal(schedule("2026-11-01T01:24:10Z", "2026-12-01T22:30:00Z"), true);
});

test("skips scheduled runs after a successful collection in the same Seoul month", () => {
  assert.equal(schedule("2026-12-01T22:40:00Z", "2026-12-02T22:30:00Z"), false);
  assert.equal(schedule("2026-11-30T22:40:00Z", "2026-12-20T22:30:00Z"), false);
});

test("collects when no previous collection time is known", () => {
  assert.equal(schedule(null, "2026-12-02T22:30:00Z"), true);
});

test("always collects on manual runs", () => {
  const decision = decideFoodSync({
    eventName: "workflow_dispatch",
    lastCollectedAt: new Date("2026-12-02T00:00:00Z"),
    now: new Date("2026-12-02T01:00:00Z"),
  });

  assert.equal(decision.run, true);
});

test("reads the latest success time from report.json and index.json", (t) => {
  const foodDir = fs.mkdtempSync(path.join(os.tmpdir(), "food-sync-"));
  t.after(() => fs.rmSync(foodDir, { recursive: true, force: true }));

  assert.equal(readLastFoodCollectedAt(foodDir), null);

  fs.writeFileSync(
    path.join(foodDir, "index.json"),
    JSON.stringify({ source: { collectedAt: "2026-11-01T01:24:10.256Z" } })
  );
  assert.equal(readLastFoodCollectedAt(foodDir).toISOString(), "2026-11-01T01:24:10.256Z");

  fs.writeFileSync(path.join(foodDir, "report.json"), JSON.stringify({ generatedAt: "2026-12-02T01:00:00.000Z" }));
  assert.equal(readLastFoodCollectedAt(foodDir).toISOString(), "2026-12-02T01:00:00.000Z");

  fs.writeFileSync(path.join(foodDir, "report.json"), JSON.stringify({ generatedAt: "not a date" }));
  assert.equal(readLastFoodCollectedAt(foodDir).toISOString(), "2026-11-01T01:24:10.256Z");
});
