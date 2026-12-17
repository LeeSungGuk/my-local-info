// 언어별 날짜 표기. 한국어는 지금 화면 표기를 그대로 쓰고, 외국어는 Intl로 그 언어의 표기를 쓴다.
// 날짜는 "YYYY-MM-DD" 문자열이고 시간대와 상관없는 달력 날짜라 UTC로 읽는다.
import { formatKstDateTime } from "./detail-facts.ts";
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

// 날짜(글 작성일, 인허가일 등). 한국어는 원문 표기("2026-12-11") 그대로다. 읽을 수 없는 값은 그대로 둔다.
export function formatLocaleDate(localeCode: string, date: string): string {
  if (localeCode === DEFAULT_LOCALE) return date;
  const time = toUtc(date);
  return time === null ? date : dateFormat(localeCode, false).format(time);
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

function langTagOf(localeCode: string) {
  return getSiteLocale(localeCode)?.langTag ?? localeCode;
}

// 짧은 날짜(오늘·이번 주 묶음). 올해면 연도를 빼고 요일을 붙인다. 예: "Fri, Dec 11", "12月11日(金)".
// 한국어는 쓰지 않는다(묶음 화면이 "12.11(금)" 표기를 그대로 쓴다).
export function formatLocaleShortDate(localeCode: string, date: string, today: string): string {
  const time = toUtc(date);
  if (time === null) return date;
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(langTagOf(localeCode), {
    ...(sameYear ? { weekday: "short" as const } : { year: "numeric" as const }),
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(time);
}

// 요일 이름. 한국어는 "금요일", 영어는 "Friday"
export function formatLocaleWeekday(localeCode: string, date: string): string {
  const time = toUtc(date);
  if (time === null) return date;
  if (localeCode === DEFAULT_LOCALE) {
    return `${"일월화수목금토"[new Date(time).getUTCDay()]}요일`;
  }
  return new Intl.DateTimeFormat(langTagOf(localeCode), { weekday: "long", timeZone: "UTC" }).format(time);
}

// 한국시간 날짜와 시각(수집 시각). 한국어는 formatKstDateTime 표기를 쓴다. 읽을 수 없는 값은 그대로 둔다.
export function formatLocaleKstDateTime(localeCode: string, value: string): string {
  if (localeCode === DEFAULT_LOCALE) return formatKstDateTime(value);
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(langTagOf(localeCode), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul",
  }).format(date);
}
