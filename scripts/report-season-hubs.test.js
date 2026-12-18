/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const script = path.join(__dirname, "report-season-hubs.mjs");

function runWithEventsIndex(index, { githubActions = false } = {}) {
  const cwd = mkdtempSync(path.join(os.tmpdir(), "season-hubs-"));
  const target = path.join(cwd, "public", "data", "events", "index.json");
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, typeof index === "string" ? index : JSON.stringify(index));
  const result = spawnSync(process.execPath, [script], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GITHUB_ACTIONS: githubActions ? "true" : "" },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

test("logs one line when an unlinked hub's festival shows up in event data and still exits 0", () => {
  const { status, output } = runWithEventsIndex(
    {
      items: [
        { id: "seoul-event-900001", title: "2027 영등포 여의도봄꽃축제" },
        { id: "seoul-event-159958", title: "2026 서울빛초롱축제" },
      ],
    },
    { githubActions: true },
  );

  assert.equal(status, 0);
  assert.match(
    output,
    /\[시즌 허브\] \/seasons\/yeouido-spring-flower-festival\/ 허브에 eventId가 없는데 행사 데이터에 "2027 영등포 여의도봄꽃축제"\(seoul-event-900001\)가 있습니다/,
  );
  assert.match(output, /::warning title=시즌 허브::\/seasons\/yeouido-spring-flower-festival\//);
  assert.doesNotMatch(output, /seoul-event-159958/);
});

test("says there is nothing to report when no unlinked festival is in event data", () => {
  const { status, output } = runWithEventsIndex({ items: [{ id: "seoul-event-159958", title: "2026 서울빛초롱축제" }] });

  assert.equal(status, 0);
  assert.match(output, /\[시즌 허브\] eventId가 없는 허브 \d+개의 행사가 행사 데이터에 없습니다\. 알림 없음\./);
  assert.doesNotMatch(output, /::warning/);
});

test("a missing or broken events index is a notice, not a build failure", () => {
  const { status, output } = runWithEventsIndex("{ broken");

  assert.equal(status, 0);
  assert.match(output, /행사 데이터를 확인하지 못했습니다/);
});
