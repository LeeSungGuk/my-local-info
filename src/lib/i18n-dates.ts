// 언어별 날짜 표기. 한국어는 지금 화면 표기를 그대로 쓰고, 외국어는 Intl로 그 언어의 표기를 쓴다.
// 날짜는 "YYYY-MM-DD" 문자열이고 시간대와 상관없는 달력 날짜라 UTC로 읽는다.
import { DEFAULT_LOCALE, getSiteLocale } from "./i18n-locales.ts";
import { formatHubDate } from "./season-hubs.ts";
import { formatEventPeriod } from "./seoul-events.ts";

function toUtc(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function dateFormat(localeCode: string, weekday: boolean): Intl.DateTimeFormat {
  const langTag = getSiteLocale(localeCode)?.langTag ?? localeCode;
  return new Intl.DateTimeFormat(langTag, {
    year: "numeric",
    // 영어는 "Dec 11, 2026", 중국어·일본어는 "2026年12月11日"
    month: langTag === "en" ? "short" : "long",
    day: "numeric",
    ...(weekday ? { weekday: "short" as const } : {}),
    timeZone: "UTC",
  });
}

// 요일을 붙인 날짜. 한국어는 시즌 허브 표기("2026년 12월 11일(금)")다.
export function formatLocaleDateWithWeekday(localeCode: string, date: string): string {
  if (localeCode === DEFAULT_LOCALE) return formatHubDate(date);
  const time = toUtc(date);
  return time === null ? date : dateFormat(localeCode, true).format(time);
}

// 행사 기간. 한국어는 행사 카드 표기("2026-12-11 ~ 2027-01-31")다. 날짜가 없으면 noSchedule을 돌려준다.
export function formatLocaleEventPeriod(
  localeCode: string,
  event: { startDate: string; endDate: string },
  noSchedule: string,
): string {
  if (localeCode === DEFAULT_LOCALE) return formatEventPeriod(event);
  if (!event.startDate && !event.endDate) return noSchedule;

  const start = toUtc(event.startDate || event.endDate);
  const end = toUtc(event.endDate || event.startDate);
  if (start === null || end === null) return formatEventPeriod(event);
  const format = dateFormat(localeCode, false);
  return start === end ? format.format(start) : format.formatRange(start, end);
}
