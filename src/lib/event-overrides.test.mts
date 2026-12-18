import assert from "node:assert/strict";
import test from "node:test";
import { buildEventJsonLd, type EventJsonLdSource } from "./event-json-ld.ts";
import {
  applyEventFieldOverrides,
  EVENT_FIELD_OVERRIDES,
  findEventOverrideNotices,
  formatEventOverrideNotice,
  getEventFieldOverrides,
  type EventFieldOverride,
} from "./event-overrides.ts";
import { SEASON_HUBS } from "./season-hubs.ts";

const lanternTime: EventFieldOverride = {
  eventId: "seoul-event-159958",
  field: "timeText",
  collected: "18:00 ~ 23:00",
  official: "매일 18:00~23:00. 12월 31일은 다음 날 01:00까지",
  source: { label: "서울빛초롱축제 FAQ", url: "https://www.stolantern.com/posts/5?menuId=22" },
  checkedAt: "2026-12-05",
};

const lanternInquiry: EventFieldOverride = {
  ...lanternTime,
  field: "inquiry",
  collected: "02-3788-8168",
  official: "일반 문의 02-120",
};

const collectedLantern: EventJsonLdSource & { inquiry: string; target: string } = {
  id: "seoul-event-159958",
  title: "2026 서울빛초롱축제",
  district: "종로구",
  venue: "청계천 일대(청계광장 ~ 삼일교) ",
  startDate: "2026-12-11",
  endDate: "2027-01-31",
  timeText: "18:00 ~ 23:00",
  fee: "무료",
  isFree: true,
  organizer: "서울관광재단",
  detailUrl: "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=159958&menuNo=200013",
  summary: "종로구 · 청계천 일대(청계광장 ~ 삼일교) 에서 열리는 기타 행사입니다.",
  inquiry: "02-3788-8168",
  target: "누구나",
};

test("the event detail reads official values over the collected ones and keeps other fields", () => {
  const event = applyEventFieldOverrides(collectedLantern, [lanternTime, lanternInquiry]);

  assert.equal(event.timeText, "매일 18:00~23:00. 12월 31일은 다음 날 01:00까지");
  assert.equal(event.inquiry, "일반 문의 02-120");
  assert.equal(event.venue, collectedLantern.venue);
  assert.equal(collectedLantern.timeText, "18:00 ~ 23:00", "the collected record is not changed");
  assert.equal(applyEventFieldOverrides({ ...collectedLantern, id: "seoul-event-000000" }, [lanternTime]).timeText, "18:00 ~ 23:00");
});

test("the event JSON-LD follows the overridden hours instead of the collected 23:00 close", () => {
  const before = buildEventJsonLd(collectedLantern)!;
  const after = buildEventJsonLd(applyEventFieldOverrides(collectedLantern, [lanternTime]))!;

  assert.equal(before.endDate, "2027-01-31T23:00:00+09:00");
  assert.equal(after.startDate, "2026-12-11");
  assert.equal(after.endDate, "2027-01-31");
  assert.equal(after.location.name, before.location.name);
});

test("build notices: collected value caught up, collected value changed, event detail gone", () => {
  const events = [
    { id: "seoul-event-159958", timeText: "매일 18:00~23:00. 12월 31일은 다음 날 01:00까지", inquiry: "02-3788-8199", target: "누구나" },
  ];
  const notices = findEventOverrideNotices(events, [
    lanternTime,
    lanternInquiry,
    { ...lanternTime, eventId: "seoul-event-159960" },
  ]);

  assert.deepEqual(
    notices.map(({ kind, override }) => [kind, override.eventId, override.field]),
    [
      ["collected-matches-official", "seoul-event-159958", "timeText"],
      ["collected-changed", "seoul-event-159958", "inquiry"],
      ["event-missing", "seoul-event-159960", "timeText"],
    ],
  );
  assert.match(formatEventOverrideNotice(notices[0]), /수집 값이 공식 값과 같아졌습니다/);
  assert.match(formatEventOverrideNotice(notices[1]), /"02-3788-8168"에서 "02-3788-8199"\(으\)로 바뀌었습니다/);
  assert.match(formatEventOverrideNotice(notices[2]), /행사 상세가 없어/);
});

test("no notice while the collected value is still the one the override was written against", () => {
  assert.deepEqual(findEventOverrideNotices([{ ...collectedLantern }], [lanternTime, lanternInquiry]), []);
  assert.deepEqual(findEventOverrideNotices([{ ...collectedLantern, timeText: " 18:00 ~ 23:00 " }], [lanternTime]), []);
});

test("every override names an official https source, a check date and a real change", () => {
  const keys = new Set<string>();
  for (const override of EVENT_FIELD_OVERRIDES) {
    assert.match(override.eventId, /^seoul-event-\d+$/);
    assert.match(override.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(override.source.label.trim());
    assert.equal(new URL(override.source.url).protocol, "https:");
    assert.notEqual(override.official.trim(), override.collected.trim(), `${override.eventId} ${override.field}`);
    keys.add(`${override.eventId}:${override.field}`);
  }
  assert.equal(keys.size, EVENT_FIELD_OVERRIDES.length, "one override per event field");
  assert.equal(getEventFieldOverrides("seoul-event-159958").length, 2);
});

test("an overridden hub event shows the same hours, inquiry and audience as its hub", () => {
  const hubFactLabel = { timeText: "시간", inquiry: "문의", target: "이용 대상" } as const;
  for (const hub of SEASON_HUBS) {
    for (const override of hub.eventId === undefined ? [] : getEventFieldOverrides(hub.eventId)) {
      const fact = hub.facts.find((item) => item.label === hubFactLabel[override.field]);
      assert.equal(override.official, fact?.text, `${hub.slug} ${override.field}`);
    }
  }
});

test("the skating rink detail shows the official Dec 24 and Dec 31 late hours the collected text leaves out", () => {
  const collectedSkating = {
    ...collectedLantern,
    id: "seoul-event-159961",
    timeText: "10:00~21:30 (금,토 ~24:30)",
    inquiry: "02-120",
    target: "누구나",
  };
  const event = applyEventFieldOverrides(collectedSkating);

  assert.match(event.timeText, /12월 24일, 12월 31일은 다음 날 01:00까지/);
  assert.match(event.timeText, /금·토 10:00~다음 날 00:30/);
  assert.equal(event.inquiry, "02-120", "the collected inquiry already matches the official one");
  assert.equal(event.target, "2020년생 및 이전 출생자");
  assert.equal(buildEventJsonLd(event)!.endDate, collectedSkating.endDate, "mixed hours stay a date, not a guessed clock time");
});

test("the audience override raises the same build notices as hours and inquiry", () => {
  const skatingTarget = EVENT_FIELD_OVERRIDES.find(
    (override) => override.eventId === "seoul-event-159961" && override.field === "target",
  )!;
  const collected = { id: "seoul-event-159961", timeText: "10:00~21:30 (금,토 ~24:30)", inquiry: "02-120" };

  assert.deepEqual(findEventOverrideNotices([{ ...collected, target: "누구나" }], [skatingTarget]), []);
  assert.equal(
    formatEventOverrideNotice(findEventOverrideNotices([{ ...collected, target: "만 6세 이상" }], [skatingTarget])[0]),
    'seoul-event-159961 target: 수집 원본이 "누구나"에서 "만 6세 이상"(으)로 바뀌었습니다. 공식 값을 다시 확인해 주세요.',
  );
  assert.equal(
    findEventOverrideNotices([{ ...collected, target: "2020년생 및 이전 출생자" }], [skatingTarget])[0].kind,
    "collected-matches-official",
  );
});
