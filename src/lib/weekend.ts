// 이번 주말 서울(/weekend/) 페이지의 행사 고르기와 문구. docs/works/weekend_page/plan.md
// 한국어판만 있는 페이지라 문구를 번역 원문 목록(i18n-messages.ts·i18n-sources.ts)에 넣지 않는다.
// 묶음 이름은 행사 목록 필터와 상황 카드의 문구를 그대로 가져다 쓴다.
import { sortEventsForListing } from "./event-visibility.ts";
import { isIndoorEvent } from "./home-summary.ts";
import { formatMessage } from "./i18n-format.ts";
import { EVENTS_MESSAGES } from "./messages/events.ts";
import { hasHubDates, SEASON_HUBS, type HubDatedPeriod, type SeasonHub } from "./season-hubs.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";
import { getSituationBySlug } from "./situations.ts";

export const WEEKEND_PATH = "/weekend/";

export type WeekendEvent = Pick<
  SeoulEventSummary,
  "id" | "title" | "category" | "district" | "venue" | "startDate" | "endDate" | "timeText" | "target" | "isFree" | "summary"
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

// 소개 문단 틀(숏티 문구, 2026-12-18). "이번 주"는 표준 맞춤법대로 띄어 쓴다.
// 자리 표시: {range} "12월 19~20일", {date} "12월 20일(일)", {count} 행사 수, {free} 무료 행사 수, {long} 긴 전시 수
export const WEEKEND_INTRO_TEMPLATES = {
  weekend: "{range} 서울 주말 행사 {count}개를 모았습니다. 이번 주 서울 행사와 축제 가운데 토요일이나 일요일에 열리는 것만 골랐습니다.",
  sunday: "이번 주말 마지막 날인 오늘 {date} 서울에서 열리는 행사 {count}개를 모았습니다. 이번 주 서울 행사와 축제 가운데 오늘 갈 수 있는 것만 남겼습니다.",
  free: "그중 {free}개는 무료입니다.",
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

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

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

// "12월 20일(일)"
export function formatWeekendDate(date: string) {
  const { month, day } = monthDay(date);
  return `${month}월 ${day}일(${WEEKDAYS[weekdayOf(date)]})`;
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

// ── 운영 시간 문구로 그 요일에 닫는지 보기 ──
// 운영 시간(timeText)은 서울시 데이터의 자유 문장이라, 그 요일에 닫는다고 분명히 적은 경우만 닫는 것으로 본다.
// 요일을 늘어놓고 그 요일이 없거나("매주 수요일"), 그 요일 뒤에 휴관·휴무가 붙은 경우다.
// "매일", "주말", "홈페이지 참고", "프로그램별 상이"처럼 다른 날이 있을 수 있는 문구는 연다고 본다.

// 범위("화-일")를 펼치는 요일 순서. 월=0 … 일=6
const DAY_ORDER = "월화수목금토일";
const SATURDAY = 5;
const SUNDAY = 6;
const HANGUL = /[가-힣]/;
const DIGIT = /\d/;
// 요일 뒤에 숫자(시각) 없이 바로 휴관·휴무가 오면 닫는 날이다. "매주 월 정기휴무", "(※매주 일요일 휴관)", "일·월요일, 공휴일 휴무"
const CLOSED_AFTER = /^[^\d]{0,12}?(?:휴관|휴무|휴장|공연\s*없음)/;
const RANGE_BETWEEN = /^\s*[-~–]\s*$/;
const LIST_BETWEEN = /^[\s,·・、/&및와과]*$/;
const EVERY_DAY = /매일|상시|연중|24시간/;
const UNCERTAIN = /홈페이지|참고|참조|상이|별도|변동|협의|문의/;

interface DayToken {
  day: number;
  start: number;
  end: number;
}

// 낱말 안의 글자("평일", "1월", "일반")가 아닌 요일 글자. 뒤에 "요일"이 붙으면 함께 읽는다.
function findDayTokens(text: string): DayToken[] {
  const tokens: DayToken[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const day = DAY_ORDER.indexOf(text[index]);
    if (day < 0) continue;
    const prev = text[index - 1] ?? "";
    const next = text[index + 1] ?? "";
    if (HANGUL.test(prev) || DIGIT.test(prev)) continue;
    if (HANGUL.test(next) && next !== "요" && next !== "휴") continue;
    tokens.push({ day, start: index, end: text.startsWith("요일", index + 1) ? index + 3 : index + 1 });
  }
  return tokens;
}

function expandDayRange(from: number, to: number) {
  const days = [from];
  for (let day = from; day !== to; ) {
    day = (day + 1) % 7;
    days.push(day);
  }
  return days;
}

interface DaySpan {
  days: number[];
  start: number;
  end: number;
}

// 요일 묶음과 그 위치. "화-일"은 한 묶음이다.
function groupDayTokens(text: string, tokens: DayToken[]) {
  const groups: DaySpan[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (next && RANGE_BETWEEN.test(text.slice(token.end, next.start))) {
      groups.push({ days: expandDayRange(token.day, next.day), start: token.start, end: next.end });
      index += 1;
    } else {
      groups.push({ days: [token.day], start: token.start, end: token.end });
    }
  }
  return groups;
}

// 요일 묶음과 "주말", "평일·주중"을 글 순서대로
function findDaySpans(text: string) {
  const spans = groupDayTokens(text, findDayTokens(text));
  const addWord = (pattern: RegExp, days: number[]) => {
    for (const match of text.matchAll(pattern)) spans.push({ days, start: match.index, end: match.index + match[0].length });
  };
  addWord(/주말/g, [SATURDAY, SUNDAY]);
  addWord(/평일|주중/g, [0, 1, 2, 3, 4]);
  return spans.sort((a, b) => a.start - b.start);
}

// day: 0=일 … 6=토 (Date.getUTCDay)
export function isClosedOnWeekday(timeText: string, weekday: number): boolean {
  const text = timeText ?? "";
  const target = (weekday + 6) % 7;
  const open = new Set<number>();
  const closed = new Set<number>();
  const spans = findDaySpans(text);

  // 구분 기호로만 이어진 요일("토·일", "일·월요일", "토요일과 일요일")은 한 목록이다.
  // 휴관·휴무는 바로 앞 목록에만 붙는다. 다음 요일이 나오면 거기서 끊어 "화~토 운영 / 일·월 휴관"의 토요일을 닫지 않는다.
  let listStart = 0;
  for (let index = 0; index < spans.length; index += 1) {
    const next = spans[index + 1];
    if (next && LIST_BETWEEN.test(text.slice(spans[index].end, next.start))) continue;
    const tail = text.slice(spans[index].end, next ? next.start : text.length);
    const bucket = CLOSED_AFTER.test(tail) ? closed : open;
    for (const span of spans.slice(listStart, index + 1)) for (const day of span.days) bucket.add(day);
    listStart = index + 1;
  }

  if (open.has(target)) return false;
  if (closed.has(target)) return true;
  // 요일을 늘어놓았는데 그 요일이 없으면 닫는 날이다. 다른 날이 있을 수 있는 문구면 연다고 본다.
  return open.size > 0 && !EVERY_DAY.test(text) && !UNCERTAIN.test(text);
}

function firstDay(event: Pick<WeekendEvent, "startDate" | "endDate">) {
  return event.startDate || event.endDate;
}

function lastDay(event: Pick<WeekendEvent, "startDate" | "endDate">) {
  return event.endDate || event.startDate;
}

// 그날이 행사 기간 안이고, 운영 시간 문구가 그 요일에 닫는다고 하지 않으면 연다.
export function isOpenOnDate(event: Pick<WeekendEvent, "startDate" | "endDate" | "timeText">, date: string) {
  const first = firstDay(event);
  const last = lastDay(event);
  if (!first || first > date || last < date) return false;
  return !isClosedOnWeekday(event.timeText, weekdayOf(date));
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

export interface WeekendGuide<T> {
  today: string;
  target: WeekendTarget;
  range: string;
  // 이번 주말 행사(긴 전시·상설 행사 제외), 행사 목록과 같은 순서
  events: WeekendItem<T>[];
  hubs: SeasonHub[];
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
      .filter((hub): hub is SeasonHub & { period: HubDatedPeriod } => hasHubDates(hub.period))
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

  return [
    isSundayView(guide) ? WEEKEND_INTRO_TEMPLATES.sunday : WEEKEND_INTRO_TEMPLATES.weekend,
    guide.free.length > 0 ? WEEKEND_INTRO_TEMPLATES.free : "",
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
