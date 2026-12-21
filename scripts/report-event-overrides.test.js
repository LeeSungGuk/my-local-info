/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { spawnSync } = require("node:child_process");
const { mkdirSync, mkdtempSync, writeFileSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const script = path.join(__dirname, "report-event-overrides.mjs");
const DDP_REQUEST =
  "기존 DDP 건축투어(https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=156552&menuNo=200110) 삭제해주시고, 새로 업로드 부탁드립니다.";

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
        {
          id: "seoul-event-157363",
          timeText: "[2-11월] 화-일 10:00~20:00 / [3-10월] 화-금 10:00~21:00 / 주말·공휴일 10:00~22:00",
        },
        { id: "seoul-event-158747", title: "DDP 건축투어 2026" },
      ],
    },
    "items/seoul-event-159958.json": { id: "seoul-event-159958", timeText: "18:00 ~ 23:00", inquiry: "02-3788-8168" },
    "items/seoul-event-158747.json": { id: "seoul-event-158747", description: DDP_REQUEST, program: "투어 프로그램입니다." },
  });

  assert.equal(status, 0);
  assert.match(output, /덮어쓰기 7건, 문장 지우기 1건 모두 그대로 씁니다/);
  assert.doesNotMatch(output, /::warning/);
});

test("logs each sentence it removes, and warns about request-like sentences no rule covers", () => {
  const { status, output } = runWithEventFiles(
    {
      "index.json": {
        items: [
          { id: "seoul-event-158747", title: "DDP 건축투어 2026" },
          { id: "seoul-event-2", title: "가을 음악회" },
          { id: "seoul-event-3", title: "야외 영화제" },
        ],
      },
      "items/seoul-event-158747.json": { id: "seoul-event-158747", description: DDP_REQUEST },
      "items/seoul-event-2.json": { id: "seoul-event-2", description: "공연 안내입니다. 기존 게시물은 삭제 부탁드립니다." },
      "items/seoul-event-3.json": { id: "seoul-event-3", description: "사전 신청 부탁드립니다. 인증샷을 SNS에 올려주세요." },
    },
    { githubActions: true },
  );

  assert.equal(status, 0);
  assert.match(output, /\[행사 덮어쓰기\] seoul-event-158747 description: 문장을 지우고 보여 줍니다: "기존 DDP 건축투어/);
  assert.match(output, /::warning title=행사 덮어쓰기::seoul-event-2 description: 관리 요청 글로 보이는 문장이 있습니다.*"기존 게시물은 삭제 부탁드립니다\."/);
  assert.doesNotMatch(output, /seoul-event-3/);
  assert.doesNotMatch(output, /seoul-event-158747 description: 관리 요청/);
});

test("a missing or broken events index is a notice, not a build failure", () => {
  const { status, output } = runWithEventFiles({ "index.json": "{ broken" });

  assert.equal(status, 0);
  assert.match(output, /확인하지 못했습니다/);
});
