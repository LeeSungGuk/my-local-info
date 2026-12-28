import assert from "node:assert/strict";
import test from "node:test";
import { isClosedOnWeekday, isOpenOnDate } from "./event-open-days.ts";
import { EVENT_FIELD_OVERRIDES } from "./event-overrides.ts";
import { EVENTS_MESSAGES } from "./messages/events.ts";
import { fitPageTitle } from "./page-metadata.ts";
import type { SeasonHub } from "./season-hubs.ts";
import { getSituationBySlug } from "./situations.ts";
import {
  buildWeekendGuide,
  formatWeekendDate,
  formatWeekendEventPeriod,
  formatWeekendHours,
  formatWeekendRange,
  getOpenDaysLabel,
  getWeekendAnswers,
  getWeekendDescription,
  getWeekendHeading,
  getWeekendIntro,
  getWeekendTarget,
  isKidFriendlyEvent,
  isLongRunningEvent,
  LONG_RUNNING_SHOW_LIMIT,
  WEEKEND_GROUP_LABELS,
  WEEKEND_MIN_EVENTS,
  type WeekendEvent,
} from "./weekend.ts";

const SATURDAY = 6;
const SUNDAY = 0;

function event(overrides: Partial<WeekendEvent> & Pick<WeekendEvent, "id">): WeekendEvent {
  return {
    title: `행사 ${overrides.id}`,
    category: "전시/미술",
    district: "종로구",
    venue: "광장",
    startDate: "2026-12-19",
    endDate: "2026-12-20",
    timeText: "10:00~18:00",
    inquiry: "",
    target: "누구나",
    isFree: false,
    summary: "",
    ...overrides,
  };
}

function hub(slug: string, startDate: string, endDate: string): SeasonHub {
  return { slug, name: slug, period: { confirmed: true, startDate, endDate, sources: [] } } as unknown as SeasonHub;
}

test("weekday builds show the coming Saturday and Sunday", () => {
  for (const today of ["2026-12-14", "2026-12-16", "2026-12-18"]) {
    assert.deepEqual(getWeekendTarget(today), {
      saturday: "2026-12-19",
      sunday: "2026-12-20",
      days: ["2026-12-19", "2026-12-20"],
    });
  }
});

test("the Saturday build shows that Saturday and Sunday", () => {
  assert.deepEqual(getWeekendTarget("2026-12-19"), {
    saturday: "2026-12-19",
    sunday: "2026-12-20",
    days: ["2026-12-19", "2026-12-20"],
  });
});

test("the Sunday build keeps the same weekend but shows only Sunday", () => {
  assert.deepEqual(getWeekendTarget("2026-12-20"), {
    saturday: "2026-12-19",
    sunday: "2026-12-20",
    days: ["2026-12-20"],
  });
});

test("the Monday build moves to the next weekend", () => {
  assert.equal(getWeekendTarget("2026-12-21").saturday, "2026-12-26");
  assert.equal(getWeekendTarget("2026-12-21").sunday, "2026-12-27");
});

test("weekends across month and year ends", () => {
  assert.deepEqual(getWeekendTarget("2026-12-31").days, ["2027-01-02", "2027-01-03"]);
  assert.deepEqual(getWeekendTarget("2026-01-29").days, ["2026-01-31", "2026-02-01"]);
  assert.deepEqual(getWeekendTarget("2022-12-30").days, ["2022-12-31", "2023-01-01"]);
});

test("the date range names the month once when it does not change", () => {
  assert.equal(formatWeekendRange(getWeekendTarget("2026-12-18")), "12월 19~20일");
  assert.equal(formatWeekendRange(getWeekendTarget("2026-12-21")), "12월 26~27일");
  assert.equal(formatWeekendRange(getWeekendTarget("2027-01-25")), "1월 30~31일");
  assert.equal(formatWeekendRange(getWeekendTarget("2026-01-29")), "1월 31일~2월 1일");
  assert.equal(formatWeekendRange(getWeekendTarget("2022-12-30")), "12월 31일~1월 1일");
});

test("dates and event periods use short Korean forms", () => {
  assert.equal(formatWeekendDate("2026-12-20"), "12월 20일(일)");
  assert.equal(formatWeekendEventPeriod({ startDate: "2026-12-19", endDate: "2026-12-20" }, "2026-12-18"), "12.19(토) ~ 12.20(일)");
  assert.equal(formatWeekendEventPeriod({ startDate: "2026-12-19", endDate: "2026-12-19" }, "2026-12-18"), "12.19(토)");
  assert.equal(formatWeekendEventPeriod({ startDate: "2026-11-03", endDate: "2027-03-28" }, "2026-12-18"), "11.3(화) ~ 2027.3.28");
});

test("an event row shows its hours and has no hours line when they are blank", () => {
  assert.equal(formatWeekendHours(event({ id: "a", timeText: "화-일 10:00~18:00" })), "운영 시간 화-일 10:00~18:00");
  assert.equal(formatWeekendHours(event({ id: "a", timeText: " " })), null);
});

test("an event row shows the official hours that the event page shows", () => {
  for (const { eventId, field, collected, official } of EVENT_FIELD_OVERRIDES) {
    if (field !== "timeText") continue;
    assert.equal(formatWeekendHours(event({ id: eventId, timeText: collected })), `운영 시간 ${official}`);
  }
});

test("the title and H1 carry the weekend dates and fit the title limit", () => {
  const heading = getWeekendHeading({ range: "12월 19~20일" });
  assert.equal(heading, "이번 주말 서울 행사·축제 (12월 19~20일)");
  assert.equal(fitPageTitle(heading), heading);
  const longest = getWeekendHeading({ range: "12월 31일~1월 1일" });
  assert.equal(fitPageTitle(longest), longest);
});

test("hours that list only weekdays or close on that day count as closed", () => {
  const closedBoth = [
    "매주 수요일 18:30 ~ 20:35 (18:30 식사 / 19:30 공연)",
    "수요일·목요일 10:00~12:00 / 14:00~16:00",
    "매주 화요일 11:00~12:00 / 14:00~15:00",
    "월-금 10:00~17:00 / 주말, 공휴일 휴관",
  ];
  for (const text of closedBoth) {
    assert.equal(isClosedOnWeekday(text, SATURDAY), true, text);
    assert.equal(isClosedOnWeekday(text, SUNDAY), true, text);
  }

  const saturdayOnly = [
    "매주 월-토 10:00~18:00 ※ 상설체험 (※매주 일요일 휴관)",
    "화-토 10:00-17:30 ※ 일·월요일, 공휴일 휴무",
    "월-목 9:00~19:00, 금-토 9:00~21:00",
    "월-금 12:00~18:00, 토 11:00~17:00 (일휴무)",
    "매주 토요일 10:30 ~ 13:30",
    "목요일 18:00~20:00, 토요일 10:00~12:00",
  ];
  for (const text of saturdayOnly) {
    assert.equal(isClosedOnWeekday(text, SATURDAY), false, text);
    assert.equal(isClosedOnWeekday(text, SUNDAY), true, text);
  }

  assert.equal(isClosedOnWeekday("매주 일요일 14:00 ~ 15:30", SATURDAY), true);
  assert.equal(isClosedOnWeekday("매주 일요일 14:00 ~ 15:30", SUNDAY), false);
});

test("a closure word closes only the day list right before it", () => {
  // 다음 요일이 나오면 거기서 끊는다. 시각이 없어도 앞 요일은 닫지 않는다.
  for (const text of ["화~토 운영 / 일·월 휴관", "토요일 공연, 일요일 휴관", "토 운영 일 휴무"]) {
    assert.equal(isClosedOnWeekday(text, SATURDAY), false, text);
    assert.equal(isClosedOnWeekday(text, SUNDAY), true, text);
  }
  assert.equal(isClosedOnWeekday("주말 운영, 평일 휴관", SATURDAY), false);
  assert.equal(isClosedOnWeekday("주말 운영, 평일 휴관", SUNDAY), false);
  // 구분 기호로만 이은 요일은 한 목록이라 함께 닫는다.
  for (const text of ["토, 일 휴관", "토요일과 일요일 휴관", "토·일·공휴일 휴무", "월요일, 주말 휴관"]) {
    assert.equal(isClosedOnWeekday(text, SATURDAY), true, text);
    assert.equal(isClosedOnWeekday(text, SUNDAY), true, text);
  }
});

test("hours that may open on weekends count as open", () => {
  const open = [
    "10:00~18:00",
    "매일 오전 8시-오후8시",
    "12:00~22:00 * 매주 월 정기휴무",
    "화-일요일 10:00~17:00 ※ 월요일, 1월 1일, 설날과 추석 당일 휴관",
    "09:00 ~ 18:00 (화요일 휴관)",
    "평일(화-금) 10:00~20:00, 주말 및 공휴일 10:00~19:00",
    "월, 화, 목, 금, 일요일 10:00~18:00 수, 토요일 10:00~21:00",
    "10:00~17:00, 매일 ※매주 월요일 휴관",
    "주중 9:00~18:00 / 주말 9:00~17:00",
    "화-금 19:30 / 토 15:00, 19:00 / 일 15:00",
    "금 19:30 / 크리스마스이브 19:30 / 토·일·크리스마스 13:00, 16:00",
    "1회차:10:30(한국어) / 2회차:14:30(영어)",
    // 평일만 적었지만 다른 시간이 있다고 안내한다(서울시립미술관 서소문본관은 주말에도 연다).
    "화-목 10:00~20:00 / 금 10:00~21:00 *상세 시간은 홈페이지 참고",
    "프로그램별 상이",
    "",
  ];
  for (const text of open) {
    assert.equal(isClosedOnWeekday(text, SATURDAY), false, text);
    assert.equal(isClosedOnWeekday(text, SUNDAY), false, text);
  }
});

test("an event opens on a date inside its period unless its hours close that weekday", () => {
  const exhibition = event({ id: "a", startDate: "2026-12-01", endDate: "2026-12-19" });
  assert.equal(isOpenOnDate(exhibition, "2026-12-19"), true);
  assert.equal(isOpenOnDate(exhibition, "2026-12-20"), false);
  assert.equal(isOpenOnDate(event({ id: "b", startDate: "2026-12-20", endDate: "" }), "2026-12-20"), true);
  assert.equal(isOpenOnDate(event({ id: "c", startDate: "", endDate: "" }), "2026-12-20"), false);
  assert.equal(isOpenOnDate(event({ id: "d", timeText: "매주 수요일 19:00" }), "2026-12-19"), false);
});

test("long-running events started before Saturday and run about three months or more", () => {
  const target = { saturday: "2026-12-19" };
  assert.equal(isLongRunningEvent({ startDate: "2026-11-03", endDate: "2027-03-28" }, target), true);
  assert.equal(isLongRunningEvent({ startDate: "2026-10-01", endDate: "2026-12-31" }, target), false);
  // 이번 주말에 새로 여는 행사는 길어도 이번 주말 행사다.
  assert.equal(isLongRunningEvent({ startDate: "2026-12-19", endDate: "2027-06-30" }, target), false);
});

test("kid-friendly events name children or families and are not group-only", () => {
  assert.equal(isKidFriendlyEvent({ title: "연말가족공연 [산타찾기]", target: "어린이 및 가족" }), true);
  assert.equal(isKidFriendlyEvent({ title: "실험실", target: "남녀노소 누구나 (미취학 아동의 경우, 보호자 동반 시" }), true);
  assert.equal(isKidFriendlyEvent({ title: "마당놀이", target: "초등학생 이상 관람가" }), true);
  assert.equal(isKidFriendlyEvent({ title: "자율학습 프로그램", target: "유아 및 어린이 단체" }), false);
  assert.equal(isKidFriendlyEvent({ title: "예술아카데미", target: "성인" }), false);
  assert.equal(isKidFriendlyEvent({ title: "뮤지컬", target: "8세 이상 관람가" }), false);
});

test("group names reuse the words of the events list filters and the kids card", () => {
  assert.equal(WEEKEND_GROUP_LABELS.season, EVENTS_MESSAGES["events.seasonHeading"]);
  assert.equal(WEEKEND_GROUP_LABELS.free, EVENTS_MESSAGES["events.viewFree"]);
  assert.equal(WEEKEND_GROUP_LABELS.indoor, EVENTS_MESSAGES["events.viewIndoor"]);
  assert.equal(WEEKEND_GROUP_LABELS.districts, EVENTS_MESSAGES["events.filterHeading"]);
  assert.equal(WEEKEND_GROUP_LABELS.kids, getSituationBySlug("kids")?.cardTitle);
});

const fridayEvents = [
  event({ id: "starts-sat", startDate: "2026-12-19", endDate: "2026-12-19", isFree: true, district: "중구" }),
  event({ id: "starts-sun", startDate: "2026-12-20", endDate: "2026-12-27", target: "어린이 및 가족" }),
  event({ id: "ongoing", startDate: "2026-12-01", endDate: "2026-12-31", venue: "서울역사박물관", isFree: true }),
  event({ id: "weekday-only", startDate: "2026-12-01", endDate: "2026-12-31", timeText: "매주 수요일 19:00" }),
  event({ id: "friday-only", startDate: "2026-12-18", endDate: "2026-12-18" }),
  event({ id: "next-week", startDate: "2026-12-22", endDate: "2026-12-24" }),
  event({ id: "long", startDate: "2026-06-01", endDate: "2027-06-01", venue: "미술관" }),
];

test("the guide leaves out a hub whose schedule is not announced yet", () => {
  const unannounced = {
    slug: "cherry",
    name: "cherry",
    period: { confirmed: false, text: "2027 일정 발표 전", revisitOn: "2027-03-01", sources: [] },
  } as unknown as SeasonHub;
  const guide = buildWeekendGuide([], "2026-12-18", [unannounced, hub("lantern", "2026-12-11", "2027-01-31")]);
  assert.deepEqual(guide.hubs.map((item) => item.slug), ["lantern"]);
});

test("the guide keeps events open on the weekend in listing order and groups them", () => {
  const guide = buildWeekendGuide(fridayEvents, "2026-12-18", [
    hub("lantern", "2026-12-11", "2027-01-31"),
    hub("new-year", "2026-12-31", "2027-01-01"),
    hub("skating", "2026-12-20", "2027-02-09"),
  ]);
  assert.equal(guide.range, "12월 19~20일");
  assert.deepEqual(guide.events.map(({ event }) => event.id), ["starts-sat", "starts-sun", "ongoing"]);
  assert.deepEqual(guide.free.map(({ event }) => event.id), ["starts-sat", "ongoing"]);
  assert.deepEqual(guide.kids.map(({ event }) => event.id), ["starts-sun"]);
  assert.deepEqual(guide.indoor.map(({ event }) => event.id), ["ongoing"]);
  assert.deepEqual(guide.districts.map(({ district, items }) => [district, items.length]), [["종로구", 2], ["중구", 1]]);
  assert.deepEqual(guide.hubs.map((item) => item.slug), ["lantern", "skating"]);
  // 이번 주말 행사가 8개보다 적어 긴 전시를 함께 보인다.
  assert.deepEqual(guide.longRunning.map(({ event }) => event.id), ["long"]);
  assert.deepEqual(guide.events[0].openDays, ["2026-12-19"]);
  assert.equal(getOpenDaysLabel(guide.events[0], guide.target), "토요일만");
  assert.equal(getOpenDaysLabel(guide.events[1], guide.target), "일요일만");
  assert.equal(getOpenDaysLabel(guide.events[2], guide.target), null);
});

test("the Sunday guide keeps only Sunday events under the same weekend dates", () => {
  const guide = buildWeekendGuide(fridayEvents, "2026-12-20", []);
  assert.equal(guide.range, "12월 19~20일");
  assert.deepEqual(guide.events.map(({ event }) => event.id), ["starts-sun", "ongoing"]);
  assert.equal(getOpenDaysLabel(guide.events[0], guide.target), null);
  assert.equal(getWeekendHeading(guide), "이번 주말 서울 행사·축제 (12월 19~20일)");
  assert.equal(
    getWeekendIntro(guide),
    "오늘 12월 20일(일) 서울에서는 행사 2개가 열리고, 그중 1개는 무료입니다. 열리는 행사가 적은 주말이라 지금 진행 중인 긴 전시·상설 행사 1개도 함께 실었습니다.",
  );
  assert.match(getWeekendDescription(guide), /^오늘 12월 20일\(일\) 서울에서 열리는 행사 2개를 구별로 모았습니다\./);
});

test("long-running events stay hidden when the weekend has enough events", () => {
  const many = Array.from({ length: WEEKEND_MIN_EVENTS }, (_, index) => event({ id: `e${index}` }));
  const longs = Array.from({ length: LONG_RUNNING_SHOW_LIMIT + 3 }, (_, index) =>
    event({ id: `long${index}`, startDate: "2026-01-01", endDate: "2027-12-31" }),
  );
  assert.equal(buildWeekendGuide([...many, ...longs], "2026-12-18", []).longRunning.length, 0);
  const few = buildWeekendGuide([...many.slice(1), ...longs], "2026-12-18", []);
  assert.equal(few.events.length, WEEKEND_MIN_EVENTS - 1);
  assert.equal(few.longRunning.length, LONG_RUNNING_SHOW_LIMIT);
});

test("the intro and description state only the counts on the page", () => {
  const guide = buildWeekendGuide(fridayEvents, "2026-12-18", [hub("lantern", "2026-12-11", "2027-01-31")]);
  assert.equal(
    getWeekendIntro(guide),
    "12월 19~20일 이번 주말 서울에서는 행사 3개가 열리고, 그중 2개는 무료입니다. 열리는 행사가 적은 주말이라 지금 진행 중인 긴 전시·상설 행사 1개도 함께 실었습니다.",
  );
  assert.equal(
    getWeekendDescription(guide),
    "12월 19~20일 이번 주말 서울에서 열리는 행사 3개를 구별로 모았습니다. 무료 행사 2개, 아이와 갈만한 곳 1개, 실내 추천 1개가 있습니다. 시즌 축제 1곳도 함께 안내합니다. 진행 중인 긴 전시·상설 행사 1개도 함께 소개합니다.",
  );

  const paidOnly = buildWeekendGuide([event({ id: "paid" })], "2026-12-18", []);
  assert.equal(
    getWeekendIntro(paidOnly),
    "12월 19~20일 이번 주말 서울에서는 행사 1개가 열립니다.",
  );
  assert.equal(getWeekendDescription(paidOnly), "12월 19~20일 이번 주말 서울에서 열리는 행사 1개를 구별로 모았습니다.");
  assert.equal(
    getWeekendIntro(buildWeekendGuide([event({ id: "paid" })], "2026-12-20", [])),
    "오늘 12월 20일(일) 서울에서는 행사 1개가 열립니다.",
  );
});

test("a weekend with only long-running events does not report zero events", () => {
  const long = event({ id: "long", startDate: "2026-06-01", endDate: "2027-06-01", isFree: true });
  const closed = event({ id: "closed", timeText: "매주 수요일 19:00" });
  const guide = buildWeekendGuide([long, closed], "2026-12-18", [hub("lantern", "2026-12-11", "2027-01-31")]);
  assert.equal(guide.events.length, 0);
  assert.equal(guide.longRunning.length, 1);
  // 시즌 허브가 함께 보이므로 축제가 없다고 말하지 않는다.
  assert.equal(guide.hubs.length, 1);
  assert.doesNotMatch(getWeekendIntro(guide), /축제/);
  assert.equal(
    getWeekendIntro(guide),
    "12월 19~20일 서울 주말 행사로는 진행 중인 긴 전시·상설 행사 1개를 모았습니다. 긴 전시·상설 행사 말고 토요일이나 일요일에 열리는 서울 행사는 아직 없습니다.",
  );
  assert.equal(
    getWeekendDescription(guide),
    "12월 19~20일 이번 주말 서울에서 열리는 진행 중인 긴 전시·상설 행사 1개를 모았습니다. 시즌 축제 1곳도 함께 안내합니다.",
  );

  const sunday = buildWeekendGuide([long], "2026-12-20", []);
  assert.equal(
    getWeekendIntro(sunday),
    "오늘 12월 20일(일) 서울에서 진행 중인 긴 전시·상설 행사 1개를 모았습니다. 긴 전시·상설 행사 말고 오늘 열리는 서울 행사는 아직 없습니다.",
  );
  assert.equal(getWeekendDescription(sunday), "오늘 12월 20일(일) 서울에서 열리는 진행 중인 긴 전시·상설 행사 1개를 모았습니다.");

  // 긴 전시가 보이는 수보다 많아도 소개 문단은 다른 긴 전시가 없다고 말하지 않는다.
  const longs = Array.from({ length: LONG_RUNNING_SHOW_LIMIT + 3 }, (_, index) =>
    event({ id: `long${index}`, startDate: "2026-01-01", endDate: "2027-12-31" }),
  );
  const capped = buildWeekendGuide(longs, "2026-12-18", []);
  assert.equal(capped.events.length, 0);
  assert.equal(capped.longRunning.length, LONG_RUNNING_SHOW_LIMIT);
  assert.equal(
    getWeekendIntro(capped),
    `12월 19~20일 서울 주말 행사로는 진행 중인 긴 전시·상설 행사 ${LONG_RUNNING_SHOW_LIMIT}개를 모았습니다. 긴 전시·상설 행사 말고 토요일이나 일요일에 열리는 서울 행사는 아직 없습니다.`,
  );
  assert.doesNotMatch(getWeekendIntro(capped), /그 밖에/);
});

const EMPTY_WEEKEND_INTRO =
  "12월 19~20일 서울 주말 행사는 아직 등록되지 않았습니다. 행사 목록에서 지금 열리는 서울 행사를 확인해 주세요.";

test("an empty weekend says so instead of showing zero counts", () => {
  const guide = buildWeekendGuide([], "2026-12-18", []);
  assert.equal(getWeekendIntro(guide), EMPTY_WEEKEND_INTRO);
  assert.doesNotMatch(getWeekendDescription(guide), /0개/);

  const hubsOnly = buildWeekendGuide([], "2026-12-18", [hub("lantern", "2026-12-11", "2027-01-31")]);
  // 시즌 허브(축제)가 보여도 소개 문단은 축제가 없다고 말하지 않는다.
  assert.equal(hubsOnly.hubs.length, 1);
  assert.equal(getWeekendIntro(hubsOnly), EMPTY_WEEKEND_INTRO);
  assert.doesNotMatch(getWeekendIntro(hubsOnly), /축제/);
  assert.equal(
    getWeekendDescription(hubsOnly),
    "12월 19~20일 이번 주말 서울에서 열리는 행사를 서울시 문화행사 정보로 매일 모읍니다. 지금은 등록된 행사가 없습니다. 시즌 축제 1곳을 안내합니다.",
  );
});

test("a usual weekend and a month-change weekend read as in the copy draft", () => {
  const usual = Array.from({ length: 42 }, (_, index) => event({ id: `e${index}`, isFree: index < 18 }));
  assert.equal(
    getWeekendIntro(buildWeekendGuide(usual, "2026-12-18", [])),
    "12월 19~20일 이번 주말 서울에서는 행사 42개가 열리고, 그중 18개는 무료입니다.",
  );

  const monthChange = Array.from({ length: 5 }, (_, index) =>
    event({ id: `m${index}`, startDate: "2026-01-31", endDate: "2026-02-01" }),
  );
  assert.match(getWeekendIntro(buildWeekendGuide(monthChange, "2026-01-29", [])), /^1월 31일~2월 1일 이번 주말 서울에서는 행사 5개가 열립니다\./);
});

test("a Sunday with no events today says only today is empty", () => {
  // 일요일 배포는 토요일에 끝난 행사를 지우므로 일요일 빌드는 토요일 행사를 다 알 수 없다.
  const emptySunday =
    "오늘 12월 20일(일) 서울에서 열리는 행사는 아직 등록되지 않았습니다. 행사 목록에서 지금 열리는 서울 행사를 확인해 주세요.";

  // (a) 일요일 빌드, 일요일 0개, 토요일 행사가 데이터에 남음
  const saturdayLeft = [event({ id: "sat-hours", startDate: "2026-12-01", endDate: "2026-12-31", timeText: "매주 토요일 10:30 ~ 13:30" })];
  const sunday = buildWeekendGuide(saturdayLeft, "2026-12-20", []);
  assert.equal(sunday.events.length, 0);
  assert.equal(sunday.longRunning.length, 0);
  assert.equal(getWeekendIntro(sunday), emptySunday);
  assert.doesNotMatch(getWeekendDescription(sunday), /0개/);

  // (b) 일요일 빌드, 토·일 모두 0개
  const nextWeekOnly = [event({ id: "next-week", startDate: "2026-12-22", endDate: "2026-12-24" })];
  for (const events of [[], nextWeekOnly]) {
    assert.equal(getWeekendIntro(buildWeekendGuide(events, "2026-12-20", [])), emptySunday);
  }

  // (c) 평일 빌드, 0개는 주말 전체 문장
  assert.equal(getWeekendIntro(buildWeekendGuide(nextWeekOnly, "2026-12-18", [])), EMPTY_WEEKEND_INTRO);
});

const LANTERN = hub("lantern", "2026-12-11", "2027-01-10");
const endsAfterWeekend = (overrides: Partial<WeekendEvent> & Pick<WeekendEvent, "id">) =>
  event({ startDate: "2026-12-01", endDate: "2026-12-31", ...overrides });

function answerLines(events: WeekendEvent[], today = "2026-12-18", hubs: SeasonHub[] = []) {
  return getWeekendAnswers(buildWeekendGuide(events, today, hubs)).map(
    ({ label, entries }) => `${label} ${entries.map(({ name, notes }) => `${name}(${notes.join(", ")})`).join(", ")}`,
  );
}

test("a normal weekend answers in four lines with district, free, end date and open day", () => {
  const events = [
    event({ id: "ends", startDate: "2026-12-01", isFree: true }),
    event({ id: "one-day", startDate: "2026-12-19", endDate: "2026-12-19", district: "중구" }),
    endsAfterWeekend({ id: "free", isFree: true, timeText: "화-토 11:00~18:00 (일, 월 휴관)" }),
    endsAfterWeekend({ id: "kids", target: "어린이", timeText: "매주 일요일 14:00" }),
  ];
  assert.deepEqual(answerLines(events, "2026-12-18", [LANTERN]), [
    "이번 주말에 열리는 축제: lantern(1월 10일까지)",
    "이번 주말에 끝나는 행사 2개: 행사 one-day(중구, 토요일만), 행사 ends(종로구, 무료)",
    "무료로 볼 전시와 공연: 행사 free(종로구, 12월 31일까지, 토요일만)",
    "아이와 갈 곳: 행사 kids(종로구, 12월 31일까지, 일요일만)",
  ]);
});

test("answers link to the season page and the event page", () => {
  const answers = getWeekendAnswers(buildWeekendGuide([event({ id: "ends" })], "2026-12-18", [LANTERN]));
  assert.deepEqual(answers.flatMap(({ entries }) => entries.map(({ path }) => path)), ["/seasons/lantern", "/events/ends"]);
});

test("a one-day event leaves out its end date outside the ending line too", () => {
  const oneDay = ["a", "b", "c", "d"].map((id) => event({ id, startDate: "2026-12-19", endDate: "2026-12-19", isFree: true }));
  assert.equal(answerLines(oneDay)[1], "무료로 볼 전시와 공연: 행사 d(종로구, 토요일만)");
});

test("a line names three events while the ending count covers all of them", () => {
  const ending = ["a", "b", "c", "d", "e"].map((id) => event({ id }));
  assert.deepEqual(answerLines(ending), [
    "이번 주말에 끝나는 행사 5개 가운데: 행사 a(종로구), 행사 b(종로구), 행사 c(종로구)",
  ]);
});

test("each line names the events that end first", () => {
  const events = [
    event({ id: "ends-sun", startDate: "2026-12-01", endDate: "2026-12-20" }),
    event({ id: "ends-sat", startDate: "2026-12-01", endDate: "2026-12-19" }),
    // 행사 목록은 이번 주말에 시작하는 행사를 먼저 두지만 답 줄은 끝나는 날만 본다.
    event({ id: "new", startDate: "2026-12-19", endDate: "2027-01-20", isFree: true }),
    endsAfterWeekend({ id: "old", endDate: "2026-12-24", isFree: true }),
  ];
  assert.deepEqual(answerLines(events), [
    "이번 주말에 끝나는 행사 2개: 행사 ends-sat(종로구, 토요일만), 행사 ends-sun(종로구)",
    "무료로 볼 전시와 공연: 행사 old(종로구, 12월 24일까지), 행사 new(종로구, 1월 20일까지)",
  ]);
});

test("an event is named once, and a festival's own event is not named again", () => {
  const events = [
    event({ id: "everywhere", isFree: true, target: "어린이" }),
    endsAfterWeekend({ id: "free-kids", isFree: true, target: "어린이" }),
    endsAfterWeekend({ id: "lantern-event", isFree: true, target: "어린이" }),
  ];
  const lantern = { ...LANTERN, eventId: "lantern-event" } as SeasonHub;
  assert.deepEqual(answerLines(events, "2026-12-18", [lantern]), [
    "이번 주말에 열리는 축제: lantern(1월 10일까지)",
    "이번 주말에 끝나는 행사 1개: 행사 everywhere(종로구, 무료)",
    "무료로 볼 전시와 공연: 행사 free-kids(종로구, 12월 31일까지)",
  ]);
  assert.match(answerLines(events).join("\n"), /행사 lantern-event/);
});

test("events without a clock time are not named but still count as ending", () => {
  const vague = ["상세정보 시간내용 참조", "홈페이지 참고", "프로그램별 상이", "상설 24시간", ""];
  const clear = ["10:00", "9:30~17:00", "10: 00", "14시"];
  const toEvents = (texts: string[]) => texts.map((timeText, index) => event({ id: `${timeText}#${index}`, title: timeText, timeText }));
  assert.deepEqual(answerLines(toEvents(vague)), []);
  assert.deepEqual(answerLines(toEvents([...vague, ...clear.slice(0, 2)])), [
    "이번 주말에 끝나는 행사 7개 가운데: 10:00(종로구), 9:30~17:00(종로구)",
  ]);
  assert.deepEqual(answerLines(toEvents(clear.slice(2))), ["이번 주말에 끝나는 행사 2개: 10: 00(종로구), 14시(종로구)"]);
});

test("the free line leaves out classes and uncategorised events", () => {
  const events = ["교육/체험", "기타", "콘서트"].map((category) => endsAfterWeekend({ id: category, category, isFree: true }));
  assert.deepEqual(answerLines(events), ["무료로 볼 전시와 공연: 행사 콘서트(종로구, 12월 31일까지)"]);
});

test("the kids line puts events that name children before other family events", () => {
  const events = [
    endsAfterWeekend({ id: "family", target: "가족", endDate: "2026-12-22" }),
    endsAfterWeekend({ id: "school", target: "초등학생 이상", endDate: "2026-12-30" }),
    endsAfterWeekend({ id: "toddler", target: "유아", endDate: "2026-12-29" }),
  ];
  const child = endsAfterWeekend({ id: "title", title: "어린이 인형극", target: "", endDate: "2026-12-28" });
  assert.deepEqual(answerLines(events), [
    "아이와 갈 곳: 행사 toddler(종로구, 12월 29일까지), 행사 school(종로구, 12월 30일까지), 행사 family(종로구, 12월 22일까지)",
  ]);
  assert.match(answerLines([...events, child])[0], /^아이와 갈 곳: 어린이 인형극.*행사 toddler.*행사 school\([^)]*\)$/);
});

test("the kids line leaves out events only for members, and they stay in the kids group", () => {
  const members = endsAfterWeekend({ id: "members", target: "도서관 정회원, 회원으로 등록한 초등학생" });
  const open = endsAfterWeekend({ id: "open", target: "초등학생 (사전 등록)" });
  assert.deepEqual(answerLines([members, open]), ["아이와 갈 곳: 행사 open(종로구, 12월 31일까지)"]);
  assert.deepEqual(buildWeekendGuide([members, open], "2026-12-18", []).kids.map(({ event }) => event.id), ["members", "open"]);
});

test("the kids line puts events for anyone last", () => {
  const events = [
    endsAfterWeekend({ id: "anyone", target: "누구나, 성인, 어린이, 청소년 등", endDate: "2026-12-22" }),
    endsAfterWeekend({ id: "family", target: "가족", endDate: "2026-12-30" }),
    endsAfterWeekend({ id: "school", target: "초등학생", endDate: "2026-12-31" }),
  ];
  assert.deepEqual(answerLines(events), [
    "아이와 갈 곳: 행사 school(종로구, 12월 31일까지), 행사 family(종로구, 12월 30일까지), 행사 anyone(종로구, 12월 22일까지)",
  ]);
});

test("a Sunday that names only some of today's last events says so", () => {
  const events = ["a", "b", "c", "d"].map((id) => event({ id, startDate: "2026-12-01", endDate: "2026-12-20" }));
  assert.deepEqual(answerLines(events, "2026-12-20"), [
    "오늘 끝나는 행사 4개 가운데: 행사 a(종로구), 행사 b(종로구), 행사 c(종로구)",
  ]);
});

test("a festival that ends before the weekend is not in the festival line", () => {
  assert.deepEqual(answerLines([], "2026-12-17", [hub("ends-friday", "2026-12-01", "2026-12-18")]), []);
});

test("the Sunday build counts and names only what ends today", () => {
  const events = [
    event({ id: "sat", startDate: "2026-12-01", endDate: "2026-12-19" }),
    event({ id: "sun", startDate: "2026-12-01", endDate: "2026-12-20" }),
    endsAfterWeekend({ id: "free", isFree: true, timeText: "매주 일요일 14:00" }),
  ];
  assert.deepEqual(answerLines(events, "2026-12-20"), [
    "오늘 끝나는 행사 1개: 행사 sun(종로구)",
    "무료로 볼 전시와 공연: 행사 free(종로구, 12월 31일까지)",
  ]);
});

test("an empty weekend has no answer lines except a festival", () => {
  assert.deepEqual(answerLines([]), []);
  assert.deepEqual(answerLines([], "2026-12-18", [LANTERN]), ["이번 주말에 열리는 축제: lantern(1월 10일까지)"]);
  assert.deepEqual(answerLines([], "2026-12-20", [LANTERN]), ["오늘 열리는 축제: lantern(1월 10일까지)"]);
});

test("a festival is named all week before its weekend, with its first day until it starts", () => {
  // 2027-04-01(목)~04-05(월). 4월 3~4일이 그 주말이다.
  const spring = hub("spring", "2027-04-01", "2027-04-05");
  const builds = {
    "2027-03-26": [],
    "2027-03-28": [],
    "2027-03-29": ["이번 주말에 열리는 축제: spring(4월 1일부터 4월 5일까지)"],
    "2027-03-31": ["이번 주말에 열리는 축제: spring(4월 1일부터 4월 5일까지)"],
    "2027-04-01": ["이번 주말에 열리는 축제: spring(4월 5일까지)"],
    "2027-04-04": ["오늘 열리는 축제: spring(4월 5일까지)"],
    "2027-04-05": [],
  };
  for (const [today, expected] of Object.entries(builds)) {
    assert.deepEqual(answerLines([], today, [spring]), expected, today);
  }
});

test("the Sunday build names only festivals that are on that day", () => {
  const endsSaturday = hub("ends-saturday", "2026-12-01", "2026-12-19");
  const startsMonday = hub("starts-monday", "2026-12-21", "2026-12-31");
  assert.deepEqual(answerLines([], "2026-12-20", [endsSaturday, startsMonday, LANTERN]), ["오늘 열리는 축제: lantern(1월 10일까지)"]);
});

test("a festival with a planned period says that it may change", () => {
  const planned = {
    slug: "flower",
    name: "봄꽃축제",
    period: { confirmed: false, startDate: "2026-12-11", endDate: "2026-12-25", memo: "예정", sources: [] },
  } as unknown as SeasonHub;
  assert.deepEqual(answerLines([], "2026-12-18", [planned]), ["이번 주말에 열리는 축제: 봄꽃축제(12월 25일까지, 예정)"]);
});
