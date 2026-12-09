/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const script = path.join(__dirname, "report-event-overrides.mjs");

function runWithEventFiles(files, { githubActions = false } = {}) {
  const cwd = mkdtempSync(path.join(os.tmpdir(), "event-overrides-"));
  for (const [file, value] of Object.entries(files)) {
    const target = path.join(cwd, "public", "data", "events", file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, typeof value === "string" ? value : JSON.stringify(value));
  }
  const result = spawnSync(process.execPath, [script], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GITHUB_ACTIONS: githubActions ? "true" : "" },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

test("logs a build notice for each stale override and still exits 0", () => {
  const { status, output } = runWithEventFiles(
    { "index.json": { items: [{ id: "seoul-event-159958", timeText: "18:00 ~ 23:00", inquiry: "02-120" }] } },
    { githubActions: true },
  );

  assert.equal(status, 0);
  assert.match(output, /\[행사 덮어쓰기\] seoul-event-159958 inquiry: 수집 원본이 "02-3788-8168"에서 "02-120"\(으\)로 바뀌었습니다/);
  assert.match(output, /\[행사 덮어쓰기\] seoul-event-159960 timeText: 행사 상세가 없어/);
  assert.match(output, /::warning title=행사 덮어쓰기::seoul-event-159960 timeText/);
  assert.doesNotMatch(output, /seoul-event-159958 timeText/);
});

test("reads the detail file before the index summary, like the event detail page", () => {
  const { status, output } = runWithEventFiles({
    "index.json": {
      items: [
        { id: "seoul-event-159958", timeText: "stale", inquiry: "stale" },
        { id: "seoul-event-159960", timeText: "(일-목) 17:30~22:00 / (금-토) 17:30~22:30", inquiry: "02-3788-8168" },
        { id: "seoul-event-159961", timeText: "10:00~21:30 (금,토 ~24:30)", inquiry: "02-120", target: "누구나" },
      ],
    },
    "items/seoul-event-159958.json": { id: "seoul-event-159958", timeText: "18:00 ~ 23:00", inquiry: "02-3788-8168" },
  });

  assert.equal(status, 0);
  assert.match(output, /덮어쓰기 6건 모두 그대로 씁니다/);
  assert.doesNotMatch(output, /::warning/);
});

test("a missing or broken events index is a notice, not a build failure", () => {
  const { status, output } = runWithEventFiles({ "index.json": "{ broken" });

  assert.equal(status, 0);
  assert.match(output, /확인하지 못했습니다/);
});
