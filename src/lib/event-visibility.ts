import { endsBeforeMorning, isOpenOnDate, type OpenDaysEvent } from "./event-open-days.ts";

export interface EventDateRange {
  startDate: string;
  endDate: string;
}

const SEOUL_TIME_ZONE = "Asia/Seoul";

function getDatePart(formatter: Intl.DateTimeFormat, date: Date, type: Intl.DateTimeFormatPartTypes) {
  return formatter.formatToParts(date).find((part) => part.type === type)?.value || "";
}

export function getTodayInSeoul(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: SEOUL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const year = getDatePart(formatter, date, "year");
  const month = getDatePart(formatter, date, "month");
  const day = getDatePart(formatter, date, "day");

  return `${year}-${month}-${day}`;
}

// 행사 노출 기준은 수집 스크립트, 검색 색인, 화면, 사이트맵이 모두 이 함수를 쓴다.
export function isVisibleEvent(event: EventDateRange, today = getTodayInSeoul()) {
  const lastDay = event.endDate || event.startDate;
  return Boolean(lastDay) && lastDay >= today;
}

export function isOngoingEvent(event: EventDateRange, today = getTodayInSeoul()) {
  const effectiveStartDate = event.startDate || event.endDate;
  const effectiveEndDate = event.endDate || event.startDate;

  if (!effectiveStartDate || !effectiveEndDate) {
    return false;
  }

  return effectiveStartDate <= today && effectiveEndDate >= today;
}

export function filterVisibleEvents<T extends EventDateRange>(events: T[], today = getTodayInSeoul()) {
  return events.filter((event) => isVisibleEvent(event, today));
}

// 목록은 새로 열리는 행사를 먼저 보이고, 이미 시작한 긴 전시는 끝나는 날이 가까운 순으로 그 뒤에 둔다.
// 순서: 오늘 시작 → 오늘부터 7일 안(오늘 포함) 시작 → 진행 중 → 그 뒤 시작.
const EVENT_LISTING_GROUPS = ["startsToday", "startsWithinWeek", "ongoing", "startsLater"] as const;
type EventListingGroup = (typeof EVENT_LISTING_GROUPS)[number];

const UPCOMING_WINDOW_DAYS = 7;
const NO_DATE = "9999-12-31";

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export function getEndOfWeekInSeoul(today = getTodayInSeoul()) {
  const daysUntilSunday = (7 - new Date(`${today}T00:00:00Z`).getUTCDay()) % 7;
  return addDays(today, daysUntilSunday);
}

function firstDay(event: EventDateRange) {
  return event.startDate || event.endDate || NO_DATE;
}

function lastDay(event: EventDateRange) {
  return event.endDate || event.startDate || NO_DATE;
}

function getListingGroup(event: EventDateRange, today: string, lastUpcomingDay: string): EventListingGroup {
  const start = firstDay(event);

  if (start === today) {
    return "startsToday";
  }

  if (start < today) {
    return "ongoing";
  }

  return start <= lastUpcomingDay ? "startsWithinWeek" : "startsLater";
}

// 날짜가 같으면 구·제목 순이다. byName을 끄면 날짜가 같은 행사는 받은 순서를 지킨다(정렬은 안정적이다).
// 외국어판은 한국어 제목 순으로 정렬해 넘긴 목록을 다시 정렬하므로, 번역된 제목으로 순서가 바뀌지 않도록 끈다.
export function sortEventsForListing<T extends EventDateRange & { district?: string; title?: string }>(
  events: T[],
  today: string,
  { byName = true }: { byName?: boolean } = {},
) {
  const lastUpcomingDay = addDays(today, UPCOMING_WINDOW_DAYS - 1);
  const ranked = events.map((event) => ({
    event,
    rank: EVENT_LISTING_GROUPS.indexOf(getListingGroup(event, today, lastUpcomingDay)),
  }));

  return ranked
    .sort((a, b) => {
      if (a.rank !== b.rank) {
        return a.rank - b.rank;
      }

      const isOngoing = EVENT_LISTING_GROUPS[a.rank] === "ongoing";
      const byStart = isOngoing ? 0 : firstDay(a.event).localeCompare(firstDay(b.event));

      const byDate = byStart || lastDay(a.event).localeCompare(lastDay(b.event));
      if (byDate || !byName) {
        return byDate;
      }

      return (
        (a.event.district || "").localeCompare(b.event.district || "", "ko") ||
        (a.event.title || "").localeCompare(b.event.title || "", "ko")
      );
    })
    .map(({ event }) => event);
}

export type TodayAndWeekGroup = "startsToday" | "ongoing" | "startsThisWeek";

export interface TodayAndWeekDigest<T> {
  today: string;
  openTodayCount: number;
  // 일요일 빌드는 이번 주에 남은 날이 없어 null이다.
  startsThisWeekCount: number | null;
  highlights: { event: T; group: TodayAndWeekGroup }[];
}

const TODAY_AND_WEEK_HIGHLIGHT_LIMIT = 6;
const HIGHLIGHT_EXCLUDED_CATEGORIES = new Set(["교육/체험", "기타"]);

function startsThisWeek(event: EventDateRange, today: string, weekEnd: string) {
  const start = firstDay(event);
  return start > today && start <= weekEnd;
}

function alreadyStartedAndEndsThisWeek(event: EventDateRange, today: string, weekEnd: string) {
  return firstDay(event) < today && lastDay(event) <= weekEnd;
}

// 오래 이어지는 전시가 자리를 다 채우지 않도록 "진행 중"은 이번 주에 끝나는 행사만 고른다.
const HIGHLIGHT_GROUPS: {
  group: TodayAndWeekGroup;
  matches: (event: OpenDaysEvent, today: string, weekEnd: string) => boolean;
}[] = [
  { group: "startsToday", matches: (event, today) => firstDay(event) === today && isOpenOnDate(event, today) },
  {
    group: "ongoing",
    matches: (event, today, weekEnd) =>
      alreadyStartedAndEndsThisWeek(event, today, weekEnd) && isOpenOnDate(event, today),
  },
  { group: "startsThisWeek", matches: startsThisWeek },
];

export function selectTodayAndWeekDigest<
  T extends OpenDaysEvent & { category: string; district?: string; title?: string },
>(events: T[], today: string): TodayAndWeekDigest<T> {
  const weekEnd = getEndOfWeekInSeoul(today);
  const candidates = sortEventsForListing(
    events.filter((event) => !HIGHLIGHT_EXCLUDED_CATEGORIES.has(event.category) && !endsBeforeMorning(event, today)),
    today,
  );

  return {
    today,
    openTodayCount: events.filter((event) => isOpenOnDate(event, today)).length,
    startsThisWeekCount:
      weekEnd > today ? events.filter((event) => startsThisWeek(event, today, weekEnd)).length : null,
    highlights: HIGHLIGHT_GROUPS.flatMap(({ group, matches }) =>
      candidates.filter((event) => matches(event, today, weekEnd)).map((event) => ({ event, group })),
    ).slice(0, TODAY_AND_WEEK_HIGHLIGHT_LIMIT),
  };
}
