// 이번 주말 서울(/weekend/) 페이지의 행사 고르기와 문구. docs/works/weekend_page/plan.md
// 한국어판만 있는 페이지라 문구를 번역 원문 목록(i18n-messages.ts·i18n-sources.ts)에 넣지 않는다.
// 묶음 이름은 행사 목록 필터와 상황 카드의 문구를 그대로 가져다 쓴다.
import { firstDay, isOpenOnDate, lastDay, weekdayOf } from "./event-open-days.ts";
import { applyEventFieldOverrides } from "./event-overrides.ts";
import { sortEventsForListing } from "./event-visibility.ts";
import { isIndoorEvent } from "./home-summary.ts";
import { formatMessage } from "./i18n-format.ts";
import { EVENTS_MESSAGES } from "./messages/events.ts";
import { getSeasonHubPath, hasHubDates, SEASON_HUBS, type HubDatedPeriod, type SeasonHub } from "./season-hubs.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";
import { getSituationBySlug } from "./situations.ts";

export const WEEKEND_PATH = "/weekend/";

export type WeekendEvent = Pick<
  SeoulEventSummary,
  "id" | "title" | "category" | "district" | "venue" | "startDate" | "endDate" | "timeText" | "inquiry" | "target" | "isFree" | "summary"
>;

// 묶음 순서와 이름. 이름은 행사 목록(/events/)과 홈 상황 카드에 이미 있는 말이다.
// "아이와"는 행사 필터가 없어 홈 상황 카드(/situations/kids/)의 이름을 쓴다.
export const WEEKEND_GROUP_LABELS = {
  season: EVENTS_MESSAGES["events.seasonHeading"],
  free: EVENTS_MESSAGES["events.viewFree"],
  kids: getSituationBySlug("kids")?.cardTitle ?? "아이와 갈만한 곳",
  indoor: EVENTS_MESSAGES["events.viewIndoor"],
  districts: EVENTS_MESSAGES["events.filterHeading"],
  longRunning: "진행 중인 긴 전시·상설 행사",
} as const;

// title·H1의 앞부분이자 홈·행사 목록·시즌 허브에서 이 페이지로 가는 링크 글자
export const WEEKEND_TITLE = "이번 주말 서울 행사·축제";

// 기간이 이보다 길고 토요일 전에 시작한 행사는 "긴 전시·상설 행사"로 본다(약 3개월).
export const LONG_RUNNING_MIN_DAYS = 93;
// 이번 주말 행사가 이보다 적으면 아래에 긴 전시·상설 행사를 보인다.
export const WEEKEND_MIN_EVENTS = 8;
export const LONG_RUNNING_SHOW_LIMIT = 12;

// 소개 문단 틀.
// 자리 표시: {range} "12월 19~20일", {date} "12월 20일(일)", {count} 행사 수, {free} 무료 행사 수, {long} 긴 전시 수
export const WEEKEND_INTRO_TEMPLATES = {
  weekend: "{range} 이번 주말 서울에서는 행사 {count}개가 열리고, 그중 {free}개는 무료입니다.",
  sunday: "오늘 {date} 서울에서는 행사 {count}개가 열리고, 그중 {free}개는 무료입니다.",
  weekendNoFree: "{range} 이번 주말 서울에서는 행사 {count}개가 열립니다.",
  sundayNoFree: "오늘 {date} 서울에서는 행사 {count}개가 열립니다.",
  longRunning: "열리는 행사가 적은 주말이라 지금 진행 중인 긴 전시·상설 행사 {long}개도 함께 실었습니다.",
  // 이번 주말 행사가 하나도 없고 긴 전시·상설 행사만 있을 때.
  // 빈 주말 문장들은 축제가 없다고 말하지 않는다. 아래에 시즌 허브(축제)가 따로 보일 수 있다.
  // 긴 전시는 LONG_RUNNING_SHOW_LIMIT개만 보이므로 "그 밖에"라고 하지 않고 긴 전시·상설 행사 말고라고 쓴다.
  longRunningOnly: "{range} 서울 주말 행사로는 진행 중인 긴 전시·상설 행사 {long}개를 모았습니다. 긴 전시·상설 행사 말고 토요일이나 일요일에 열리는 서울 행사는 아직 없습니다.",
  longRunningOnlySunday: "오늘 {date} 서울에서 진행 중인 긴 전시·상설 행사 {long}개를 모았습니다. 긴 전시·상설 행사 말고 오늘 열리는 서울 행사는 아직 없습니다.",
  empty: "{range} 서울 주말 행사는 아직 등록되지 않았습니다. 행사 목록에서 지금 열리는 서울 행사를 확인해 주세요.",
  // 일요일 빌드에서 오늘 행사가 없을 때. 일요일 배포는 토요일에 끝난 행사를 지우므로 토요일은 말하지 않는다.
  emptySunday: "오늘 {date} 서울에서 열리는 행사는 아직 등록되지 않았습니다. 행사 목록에서 지금 열리는 서울 행사를 확인해 주세요.",
} as const;

const WEEKEND_ANSWER_LABELS = {
  hubs: "이번 주말에 열리는 축제:",
  hubsToday: "오늘 열리는 축제:",
  ending: "이번 주말에 끝나는 행사 {count}개:",
  endingSome: "이번 주말에 끝나는 행사 {count}개 가운데:",
  endingToday: "오늘 끝나는 행사 {count}개:",
  endingTodaySome: "오늘 끝나는 행사 {count}개 가운데:",
  free: "무료로 볼 전시와 공연:",
  kids: "아이와 갈 곳:",
} as const;
const ANSWER_NAME_LIMIT = 3;
const HOURS_TEMPLATE = "운영 시간 {timeText}";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export interface WeekendTarget {
  saturday: string;
  sunday: string;
  // 이 빌드가 보여 주는 날. 일요일 빌드는 일요일 하루다.
  days: string[];
}

// today는 한국시간 날짜(getTodayInSeoul). 월~금은 다가오는 토·일, 토요일은 그날 토·일,
// 일요일은 그 주말을 그대로 두고 일요일 하루만 본다. 월요일부터 다음 주말로 넘어간다.
export function getWeekendTarget(today: string): WeekendTarget {
  const weekday = weekdayOf(today);

  if (weekday === 0) {
    return { saturday: addDays(today, -1), sunday: today, days: [today] };
  }

  const saturday = addDays(today, 6 - weekday);
  const sunday = addDays(saturday, 1);
  return { saturday, sunday, days: [saturday, sunday] };
}

function monthDay(date: string) {
  const [, month, day] = date.split("-").map(Number);
  return { month, day };
}

// "12월 19~20일", 달이 바뀌면 "1월 31일~2월 1일"
export function formatWeekendRange({ saturday, sunday }: Pick<WeekendTarget, "saturday" | "sunday">) {
  const start = monthDay(saturday);
  const end = monthDay(sunday);
  return start.month === end.month
    ? `${start.month}월 ${start.day}~${end.day}일`
    : `${start.month}월 ${start.day}일~${end.month}월 ${end.day}일`;
}

function formatMonthDay(date: string) {
  const { month, day } = monthDay(date);
  return `${month}월 ${day}일`;
}

// "12월 20일(일)"
export function formatWeekendDate(date: string) {
  return `${formatMonthDay(date)}(${WEEKDAYS[weekdayOf(date)]})`;
}

// 행사 기간 짧은 표기. 올해 날짜는 "12.19(토)", 다른 해는 "2027.3.28"
export function formatWeekendEventPeriod(event: Pick<WeekendEvent, "startDate" | "endDate">, today: string) {
  const year = today.slice(0, 4);
  const format = (date: string) => {
    const [dateYear, month, day] = date.split("-");
    return dateYear === year
      ? `${Number(month)}.${Number(day)}(${WEEKDAYS[weekdayOf(date)]})`
      : `${dateYear}.${Number(month)}.${Number(day)}`;
  };
  const first = event.startDate || event.endDate;
  const last = event.endDate || event.startDate;
  return first === last ? format(first) : `${format(first)} ~ ${format(last)}`;
}

// 화면에는 행사 상세와 같은 공식 값을 쓴다. 쉬는 날은 수집 값(event.timeText)으로 계산한다.
// "실내 공간 출입 제한. 방문 전 문의" 같은 공식 안내에는 수집 값에 있던 쉬는 요일이 없을 수 있다.
function getShownTimeText(event: WeekendEvent) {
  return applyEventFieldOverrides(event).timeText;
}

export function formatWeekendHours(event: WeekendEvent) {
  const timeText = getShownTimeText(event);
  return timeText.trim() ? formatMessage(HOURS_TEMPLATE, { timeText }) : null;
}

function periodDays(event: Pick<WeekendEvent, "startDate" | "endDate">) {
  return Math.round((Date.parse(lastDay(event)) - Date.parse(firstDay(event))) / 86_400_000) + 1;
}

// 토요일 전에 시작해 약 3개월 넘게 이어지는 행사. 이번 주말에 새로 열리는 행사는 길어도 넣지 않는다.
export function isLongRunningEvent(event: Pick<WeekendEvent, "startDate" | "endDate">, target: Pick<WeekendTarget, "saturday">) {
  return firstDay(event) < target.saturday && periodDays(event) >= LONG_RUNNING_MIN_DAYS;
}

const KID_WORDS = /어린이|유아|아동|아이와|가족|키즈|초등|미취학|보호자\s*동반/;
// 학교·기관 단체만 받는 프로그램은 가족이 갈 수 없다.
const GROUP_ONLY = /단체/;

// 이용 대상이나 제목에 아이·가족을 적은 행사. 단체 전용은 뺀다.
export function isKidFriendlyEvent(event: Pick<WeekendEvent, "title" | "target">) {
  const target = event.target ?? "";
  if (GROUP_ONLY.test(target)) return false;
  return KID_WORDS.test(`${event.title} ${target}`);
}

export interface WeekendItem<T> {
  event: T;
  // 이번 주말 중 여는 날(target.days 안)
  openDays: string[];
}

type DatedSeasonHub = SeasonHub & { period: HubDatedPeriod };

export interface WeekendGuide<T> {
  today: string;
  target: WeekendTarget;
  range: string;
  // 이번 주말 행사(긴 전시·상설 행사 제외), 행사 목록과 같은 순서
  events: WeekendItem<T>[];
  hubs: DatedSeasonHub[];
  free: WeekendItem<T>[];
  kids: WeekendItem<T>[];
  indoor: WeekendItem<T>[];
  districts: { district: string; items: WeekendItem<T>[] }[];
  // 이번 주말 행사가 적을 때만 채운다.
  longRunning: WeekendItem<T>[];
}

function toItems<T extends WeekendEvent>(events: T[], target: WeekendTarget): WeekendItem<T>[] {
  return events.flatMap((event) => {
    const openDays = target.days.filter((date) => isOpenOnDate(event, date));
    return openDays.length > 0 ? [{ event, openDays }] : [];
  });
}

export function buildWeekendGuide<T extends WeekendEvent>(
  events: T[],
  today: string,
  hubs: readonly SeasonHub[] = SEASON_HUBS,
): WeekendGuide<T> {
  const target = getWeekendTarget(today);
  // 첫날 기준 정렬: 그날 시작 → 다음 날 시작 → 진행 중(끝나는 날 순)
  const sorted = sortEventsForListing(events, target.days[0]);
  const open = toItems(sorted, target);
  const weekendEvents = open.filter(({ event }) => !isLongRunningEvent(event, target));
  const longRunning = open.filter(({ event }) => isLongRunningEvent(event, target));
  const firstTarget = target.days[0];
  const lastTarget = target.days[target.days.length - 1];

  const byDistrict = new Map<string, WeekendItem<T>[]>();
  for (const item of weekendEvents) {
    const list = byDistrict.get(item.event.district) ?? [];
    list.push(item);
    byDistrict.set(item.event.district, list);
  }

  return {
    today,
    target,
    range: formatWeekendRange(target),
    events: weekendEvents,
    // 일정 발표 전(날짜 없음) 허브는 이번 주말에 열리는지 몰라 넣지 않는다.
    hubs: hubs
      .filter((hub): hub is DatedSeasonHub => hasHubDates(hub.period))
      .filter((hub) => hub.period.startDate <= lastTarget && hub.period.endDate >= firstTarget)
      .sort((a, b) => a.period.startDate.localeCompare(b.period.startDate) || a.slug.localeCompare(b.slug)),
    free: weekendEvents.filter(({ event }) => event.isFree),
    kids: weekendEvents.filter(({ event }) => isKidFriendlyEvent(event)),
    indoor: weekendEvents.filter(({ event }) => isIndoorEvent(event)),
    districts: [...byDistrict.entries()]
      .sort(([a], [b]) => a.localeCompare(b, "ko"))
      .map(([district, items]) => ({ district, items })),
    longRunning: weekendEvents.length < WEEKEND_MIN_EVENTS ? longRunning.slice(0, LONG_RUNNING_SHOW_LIMIT) : [],
  };
}

export function getWeekendHeading(guide: Pick<WeekendGuide<unknown>, "range">) {
  return `${WEEKEND_TITLE} (${guide.range})`;
}

function isSundayView(guide: Pick<WeekendGuide<unknown>, "target">) {
  return guide.target.days.length === 1;
}

export function getWeekendIntro(guide: WeekendGuide<unknown>) {
  const values = {
    range: guide.range,
    date: formatWeekendDate(guide.target.sunday),
    count: guide.events.length,
    free: guide.free.length,
    long: guide.longRunning.length,
  };

  if (guide.events.length === 0 && guide.longRunning.length === 0) {
    return formatMessage(
      isSundayView(guide) ? WEEKEND_INTRO_TEMPLATES.emptySunday : WEEKEND_INTRO_TEMPLATES.empty,
      values,
    );
  }

  if (guide.events.length === 0) {
    return formatMessage(
      isSundayView(guide) ? WEEKEND_INTRO_TEMPLATES.longRunningOnlySunday : WEEKEND_INTRO_TEMPLATES.longRunningOnly,
      values,
    );
  }

  const [withFree, noFree] = isSundayView(guide)
    ? [WEEKEND_INTRO_TEMPLATES.sunday, WEEKEND_INTRO_TEMPLATES.sundayNoFree]
    : [WEEKEND_INTRO_TEMPLATES.weekend, WEEKEND_INTRO_TEMPLATES.weekendNoFree];
  return [
    guide.free.length > 0 ? withFree : noFree,
    guide.longRunning.length > 0 ? WEEKEND_INTRO_TEMPLATES.longRunning : "",
  ]
    .filter(Boolean)
    .map((template) => formatMessage(template, values))
    .join(" ");
}

// description은 이 빌드에서 고른 실제 수만 적는다. 0개인 묶음은 뺀다.
export function getWeekendDescription(guide: WeekendGuide<unknown>) {
  const when = isSundayView(guide)
    ? `오늘 ${formatWeekendDate(guide.target.sunday)}`
    : `${guide.range} 이번 주말`;

  const hubs = guide.hubs.length > 0 ? `시즌 축제 ${guide.hubs.length}곳도 함께 안내합니다.` : "";

  if (guide.events.length === 0 && guide.longRunning.length === 0) {
    return [
      `${when} 서울에서 열리는 행사를 서울시 문화행사 정보로 매일 모읍니다. 지금은 등록된 행사가 없습니다.`,
      guide.hubs.length > 0 ? `시즌 축제 ${guide.hubs.length}곳을 안내합니다.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (guide.events.length === 0) {
    return [`${when} 서울에서 열리는 진행 중인 긴 전시·상설 행사 ${guide.longRunning.length}개를 모았습니다.`, hubs]
      .filter(Boolean)
      .join(" ");
  }

  const groups = [
    [WEEKEND_GROUP_LABELS.free, guide.free.length],
    [WEEKEND_GROUP_LABELS.kids, guide.kids.length],
    [WEEKEND_GROUP_LABELS.indoor, guide.indoor.length],
  ] as const;
  const listed = groups.filter(([, count]) => count > 0).map(([label, count]) => `${label} ${count}개`);
  return [
    `${when} 서울에서 열리는 행사 ${guide.events.length}개를 구별로 모았습니다.`,
    listed.length > 0 ? `${listed.join(", ")}가 있습니다.` : "",
    hubs,
    guide.longRunning.length > 0 ? `진행 중인 긴 전시·상설 행사 ${guide.longRunning.length}개도 함께 소개합니다.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// "토요일만", "일요일만". 토·일 모두 열거나 일요일 빌드면 표시하지 않는다.
export function getOpenDaysLabel(item: WeekendItem<unknown>, target: WeekendTarget) {
  if (target.days.length < 2 || item.openDays.length === target.days.length) return null;
  return item.openDays[0] === target.saturday ? "토요일만" : "일요일만";
}

export interface WeekendAnswerEntry {
  name: string;
  path: string;
  notes: string[];
}

export interface WeekendAnswer {
  label: string;
  entries: WeekendAnswerEntry[];
}

// "10:00", "10: 00", "14시". "24시간"처럼 길이를 적은 말은 시각이 아니다.
const CLOCK_TIME = /\d\s*(?:[:：]\s*\d{2}|시(?!간))/;
const NOT_A_SHOW = ["교육/체험", "기타"];
const CHILD_WORDS = /어린이|유아|초등/;
// 처음 온 사람은 참여하지 못하는 행사. "마포구립도서관 정회원, 해봄이로 등록한 초등학생"
const MEMBERS_ONLY = /정회원|등록한/;

function byLastDay(a: WeekendItem<WeekendEvent>, b: WeekendItem<WeekendEvent>) {
  return lastDay(a.event).localeCompare(lastDay(b.event));
}

function isMembersOnly({ event }: WeekendItem<WeekendEvent>) {
  return MEMBERS_ONLY.test(event.target ?? "");
}

// 대상이 "누구나"인 행사에는 아이만을 위한 행사가 아닌 것이 섞여 있어 맨 뒤에 둔다.
function kidsLineRank({ event }: WeekendItem<WeekendEvent>) {
  const target = event.target ?? "";
  if (target.includes("누구나")) return 2;
  return CHILD_WORDS.test(`${event.title} ${target}`) ? 0 : 1;
}

function toHubEntry(hub: DatedSeasonHub, today: string): WeekendAnswerEntry {
  const { period } = hub;
  const until = `${formatMonthDay(period.endDate)}까지`;
  return {
    name: hub.name,
    path: getSeasonHubPath(hub),
    notes: [
      period.startDate > today ? `${formatMonthDay(period.startDate)}부터 ${until}` : until,
      ...(period.confirmed ? [] : [period.memo]),
    ],
  };
}

function toEventEntry(
  item: WeekendItem<WeekendEvent>,
  target: WeekendTarget,
  labelAlreadySays?: "lastDay" | "free",
): WeekendAnswerEntry {
  const { event } = item;
  return {
    name: event.title.trim(),
    path: `/events/${event.id}`,
    notes: [
      event.district,
      event.isFree && labelAlreadySays !== "free" ? EVENTS_MESSAGES["events.free"] : "",
      labelAlreadySays !== "lastDay" && firstDay(event) !== lastDay(event) ? `${formatMonthDay(lastDay(event))}까지` : "",
      getOpenDaysLabel(item, target) ?? "",
    ].filter(Boolean),
  };
}

function getEndingLabel(guide: WeekendGuide<unknown>, count: number, namedCount: number) {
  const { ending, endingSome, endingToday, endingTodaySome } = WEEKEND_ANSWER_LABELS;
  const [all, some] = isSundayView(guide) ? [endingToday, endingTodaySome] : [ending, endingSome];
  return formatMessage(count > namedCount ? some : all, { count });
}

export function getWeekendAnswers(guide: WeekendGuide<WeekendEvent>): WeekendAnswer[] {
  const { target } = guide;
  const alreadyNamed = new Set(guide.hubs.map((hub) => hub.eventId));
  const pickNames = (items: WeekendItem<WeekendEvent>[]) => {
    const picked = items
      .filter(({ event }) => !alreadyNamed.has(event.id) && CLOCK_TIME.test(getShownTimeText(event)))
      .slice(0, ANSWER_NAME_LIMIT);
    for (const { event } of picked) alreadyNamed.add(event.id);
    return picked;
  };

  const ending = guide.events.filter(({ event }) => target.days.includes(lastDay(event))).sort(byLastDay);
  const freeShows = guide.free.filter(({ event }) => !NOT_A_SHOW.includes(event.category)).sort(byLastDay);
  const kids = guide.kids
    .filter((item) => !isMembersOnly(item))
    .sort((a, b) => kidsLineRank(a) - kidsLineRank(b) || byLastDay(a, b));

  // 앞줄에 나온 행사를 뒷줄에서 빼므로 화면에 보이는 순서대로 고른다.
  const namedEnding = pickNames(ending);
  const namedFree = pickNames(freeShows);
  const namedKids = pickNames(kids);

  return [
    {
      label: isSundayView(guide) ? WEEKEND_ANSWER_LABELS.hubsToday : WEEKEND_ANSWER_LABELS.hubs,
      entries: guide.hubs.map((hub) => toHubEntry(hub, guide.today)),
    },
    {
      label: getEndingLabel(guide, ending.length, namedEnding.length),
      entries: namedEnding.map((item) => toEventEntry(item, target, "lastDay")),
    },
    { label: WEEKEND_ANSWER_LABELS.free, entries: namedFree.map((item) => toEventEntry(item, target, "free")) },
    { label: WEEKEND_ANSWER_LABELS.kids, entries: namedKids.map((item) => toEventEntry(item, target)) },
  ].filter(({ entries }) => entries.length > 0);
}
