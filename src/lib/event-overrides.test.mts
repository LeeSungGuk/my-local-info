import assert from "node:assert/strict";
import test from "node:test";
import { buildEventJsonLd, type EventJsonLdSource } from "./event-json-ld.ts";
import {
  applyEventFieldOverrides,
  applyEventTextRemovals,
  EVENT_FIELD_OVERRIDES,
  EVENT_TEXT_REMOVALS,
  findEventOverrideNotices,
  findEventTextRemovalNotices,
  findSuspectedAdminRequests,
  formatEventOverrideNotice,
  formatEventTextRemovalNotice,
  formatSuspectedAdminRequest,
  getEventFieldOverrides,
  type EventFieldOverride,
  type EventTextRemoval,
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

test("the Nodeul Island exhibit detail shows the indoor access notice instead of hours, and no clock time reaches its JSON-LD", () => {
  const collectedExhibit = {
    ...collectedLantern,
    id: "seoul-event-157363",
    startDate: "2026-03-27",
    endDate: "2026-12-31",
    timeText: "[2-11월] 화-일 10:00~20:00 / [3-10월] 화-금 10:00~21:00 / 주말·공휴일 10:00~22:00",
  };
  const event = applyEventFieldOverrides(collectedExhibit);

  assert.equal(event.timeText, "노들섬 공지에 따라 12월 14일부터 실내 공간 출입 제한. 방문 전 문의");
  assert.deepEqual(findEventOverrideNotices([collectedExhibit], getEventFieldOverrides("seoul-event-157363")), []);
  assert.deepEqual(buildEventJsonLd(event), buildEventJsonLd(collectedExhibit));
  assert.equal(buildEventJsonLd(event)!.endDate, "2026-12-31");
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

// 서울 열린데이터 ETC_DESC에 2026-12-18에도 있던 글. 서울문화포털 행사 페이지에는 보이지 않는다.
const ddpRequest =
  "기존 DDP 건축투어(https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=156552&menuNo=200110) 삭제해주시고, 새로 업로드 부탁드립니다.";
const ddpProgram = "자하 하디드의 혁신적인 건축 철학이 담긴 DDP를 중심으로, 동대문 일대의 역사와 공간의 가치를 전문 해설사와 함께 살펴보는 투어 프로그램입니다.";

const tourRequestRemoval: EventTextRemoval = {
  eventId: "seoul-event-158747",
  field: "description",
  text: ddpRequest,
  reason: "등록 기관이 남긴 게시 관리 요청",
  checkedAt: "2026-12-18",
};

test("the DDP architecture tour detail drops the request to delete and re-upload and keeps the program", () => {
  const collected = { id: "seoul-event-158747", description: ddpRequest, program: ddpProgram };
  const event = applyEventTextRemovals(collected);

  assert.equal(event.description, "");
  assert.equal(event.program, ddpProgram);
  assert.equal(collected.description, ddpRequest, "the collected record is not changed");
  assert.equal(applyEventTextRemovals({ ...collected, id: "seoul-event-000000" }).description, ddpRequest);
});

test("a removal drops only the listed sentence and keeps the rest of the field as written", () => {
  const removal = { ...tourRequestRemoval, text: "기존 글은 삭제해주시고, 새로 업로드 부탁드립니다." };
  const apply = (description: string) =>
    applyEventTextRemovals({ id: "seoul-event-158747", description }, [removal]).description;

  assert.equal(apply("사전 신청 부탁드립니다. 기존 글은 삭제해주시고, 새로 업로드 부탁드립니다. 우천 시 취소됩니다."), "사전 신청 부탁드립니다. 우천 시 취소됩니다.");
  assert.equal(apply("기존 글은 삭제해주시고, 새로 업로드 부탁드립니다.\n\n투어는 1시간 걸립니다.\n집결: 1층"), "투어는 1시간 걸립니다.\n집결: 1층");
  assert.equal(apply("투어는 1시간 걸립니다."), "투어는 1시간 걸립니다.", "no change when the sentence is not there");
});

test("removal notices: the sentence left the collected text, or the event detail is gone", () => {
  const notices = findEventTextRemovalNotices(
    [{ id: "seoul-event-158747", description: "투어는 1시간 걸립니다." }],
    [tourRequestRemoval, { ...tourRequestRemoval, eventId: "seoul-event-156552" }],
  );

  assert.deepEqual(
    notices.map(({ kind, removal }) => [kind, removal.eventId]),
    [
      ["text-gone", "seoul-event-158747"],
      ["event-missing", "seoul-event-156552"],
    ],
  );
  assert.match(formatEventTextRemovalNotice(notices[0]), /^seoul-event-158747 description: 수집 원본에 지울 문장이 없습니다/);
  assert.match(formatEventTextRemovalNotice(notices[1]), /행사 상세가 없어/);
  assert.deepEqual(findEventTextRemovalNotices([{ id: "seoul-event-158747", description: ddpRequest }], [tourRequestRemoval]), []);
});

test("the build reports sentences that look like requests to the site staff and removes nothing", () => {
  const events = [
    { id: "seoul-event-1", description: `행사 안내입니다.\n${ddpRequest}`, program: "", performer: "" },
    { id: "seoul-event-2", description: "담당자님, 포스터를 교체해 주세요.", program: "기존 게시물은 내려 주세요." },
    {
      id: "seoul-event-3",
      description: "사전 신청 부탁드립니다. 인증샷을 SNS에 올려주세요. 문의는 담당자에게 해 주세요. 신청서 수정은 마감 전까지 가능합니다.",
      program: "작품 삭제 기능과 업로드 기능을 배웁니다.",
    },
  ];
  const found = findSuspectedAdminRequests(events, []);

  assert.deepEqual(
    found.map(({ eventId, field, sentence }) => [eventId, field, sentence]),
    [
      ["seoul-event-1", "description", ddpRequest],
      ["seoul-event-2", "description", "담당자님, 포스터를 교체해 주세요."],
      ["seoul-event-2", "program", "기존 게시물은 내려 주세요."],
    ],
  );
  assert.match(formatSuspectedAdminRequest(found[1]), /^seoul-event-2 description: 관리 요청 글로 보이는 문장이 있습니다/);
  assert.deepEqual(findSuspectedAdminRequests([{ ...events[0], id: "seoul-event-158747" }], [{ ...tourRequestRemoval }]), [], "a sentence a rule already removes is not reported again");
});

test("every removal names a collected field, the exact sentence, a reason and a check date", () => {
  const keys = new Set<string>();
  for (const removal of EVENT_TEXT_REMOVALS) {
    assert.match(removal.eventId, /^seoul-event-\d+$/);
    assert.match(removal.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(removal.reason.trim());
    assert.equal(removal.text, removal.text.trim(), `${removal.eventId} sentence has no outer spaces`);
    assert.ok(removal.text.length >= 10, `${removal.eventId} sentence is specific enough`);
    keys.add(`${removal.eventId}:${removal.field}:${removal.text}`);
  }
  assert.equal(keys.size, EVENT_TEXT_REMOVALS.length);
  assert.ok(EVENT_TEXT_REMOVALS.some((removal) => removal.eventId === "seoul-event-158747" && removal.text === ddpRequest));
});
