/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const script = path.join(__dirname, "report-season-hubs.mjs");

function runWithEventsIndex(index, { githubActions = false, today } = {}) {
  const cwd = mkdtempSync(path.join(os.tmpdir(), "season-hubs-"));
  const target = path.join(cwd, "public", "data", "events", "index.json");
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, typeof index === "string" ? index : JSON.stringify(index));
  const result = spawnSync(process.execPath, [script, ...(today ? [`--today=${today}`] : [])], {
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
  // 장소 목록 허브(서울 벚꽃 명소)는 대표 행사가 없어 세지 않는다. 여의도와 석촌호수 2개다.
  assert.match(output, /\[시즌 허브\] eventId가 없는 허브 2개의 행사가 행사 데이터에 없습니다\. 알림 없음\./);
  assert.doesNotMatch(output, /::warning/);
});

test("a missing or broken events index is a notice, not a build failure", () => {
  const { status, output } = runWithEventsIndex("{ broken");

  assert.equal(status, 0);
  assert.match(output, /행사 데이터를 확인하지 못했습니다/);
});

test("undated hubs are quiet before their revisit days and log one line each from that day, still exiting 0", () => {
  // 서울 벚꽃 명소는 2027-03-01, 석촌호수는 2027-03-20부터 알린다.
  const before = runWithEventsIndex({ items: [] }, { today: "2027-02-28", githubActions: true });
  assert.equal(before.status, 0);
  assert.match(before.output, /\[시즌 허브\] 일정 발표 전 허브 2개가 다시 볼 날짜 전입니다\(2027-02-28\)\. 알림 없음\./);
  assert.doesNotMatch(before.output, /::warning/);

  const cherryDue = runWithEventsIndex({ items: [] }, { today: "2027-03-01", githubActions: true });
  assert.equal(cherryDue.status, 0);
  assert.match(
    cherryDue.output,
    /\[시즌 허브\] \/seasons\/seoul-cherry-blossom\/ 허브의 다시 볼 날짜\(2027-03-01\)가 됐는데 기간이 아직 비어 있습니다\("2027 일정 발표 전"\)/,
  );
  assert.doesNotMatch(cherryDue.output, /seokchon-cherry-blossom-festival/);
  assert.doesNotMatch(cherryDue.output, /다시 볼 날짜 전입니다/);

  const due = runWithEventsIndex({ items: [] }, { today: "2027-03-20", githubActions: true });
  assert.equal(due.status, 0);
  assert.match(
    due.output,
    /\[시즌 허브\] \/seasons\/seokchon-cherry-blossom-festival\/ 허브의 다시 볼 날짜\(2027-03-20\)가 됐는데 기간이 아직 비어 있습니다\("2027 일정 발표 전"\)/,
  );
  assert.match(due.output, /::warning title=시즌 허브::\/seasons\/seokchon-cherry-blossom-festival\//);
  assert.match(due.output, /::warning title=시즌 허브::\/seasons\/seoul-cherry-blossom\//);
  assert.doesNotMatch(due.output, /다시 볼 날짜 전입니다/);
});

test("the Seokchon festival in event data is reported for its hub", () => {
  const { status, output } = runWithEventsIndex({
    items: [{ id: "seoul-event-157113", title: "[송파구청] 아름다운 봄, 벚꽃이야기 호수벚꽃축제" }],
  });

  assert.equal(status, 0);
  assert.match(
    output,
    /\/seasons\/seokchon-cherry-blossom-festival\/ 허브에 eventId가 없는데 행사 데이터에 "\[송파구청\] 아름다운 봄, 벚꽃이야기 호수벚꽃축제"\(seoul-event-157113\)가 있습니다/,
  );
});
