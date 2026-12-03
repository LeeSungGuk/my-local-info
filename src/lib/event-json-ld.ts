import { absolutePageUrl } from "./site-config.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

export type EventJsonLdSource = Pick<
  SeoulEventSummary,
  | "id"
  | "title"
  | "district"
  | "venue"
  | "startDate"
  | "endDate"
  | "timeText"
  | "fee"
  | "isFree"
  | "organizer"
  | "detailUrl"
  | "summary"
> & { description?: string; posterUrl?: string | null };

// fetch-seoul-events.js가 원본 값이 비었을 때 채우는 문구라 실제 장소·주최가 아니다
const MISSING_VENUE = "장소 정보 없음";
const UNNAMED_ORGANIZERS = new Set(["기타", "주최 정보 없음"]);
const FREE_FEES = new Set(["무료", "전석무료", "전석초대"]);

const SINGLE_TIME = /^(\d{1,2}):(\d{2})$/;
const TIME_RANGE = /^(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})$/;
const WON_PRICE = /^(?:전석|정가)?\s*(\d{1,3}(?:,\d{3})*|\d+)원$/;
const MANWON_PRICE = /^(?:전석|정가)?\s*(\d+)만(?:\s*(\d)천)?\s*원$/;

type ClockTime = { hour: number; minute: number };

function toClockTime(hour: string, minute: string): ClockTime | null {
  const time = { hour: Number(hour), minute: Number(minute) };
  return time.hour <= 23 && time.minute <= 59 ? time : null;
}

// 운영 시간 문구가 시각 하나나 "시작~끝" 범위일 때만 읽는다. 요일·회차가 섞이면 시각을 모르는 것으로 본다
function parseTimeText(timeText: string): { start: ClockTime | null; end: ClockTime | null } {
  const text = timeText.trim();
  const single = SINGLE_TIME.exec(text);
  if (single) {
    return { start: toClockTime(single[1], single[2]), end: null };
  }

  const range = TIME_RANGE.exec(text);
  if (!range) {
    return { start: null, end: null };
  }

  const start = toClockTime(range[1], range[2]);
  const end = toClockTime(range[3], range[4]);
  if (!start || !end || end.hour * 60 + end.minute <= start.hour * 60 + start.minute) {
    return { start, end: null };
  }
  return { start, end };
}

function toKstDateTime(date: string, time: ClockTime | null) {
  if (!time) {
    return date;
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date}T${pad(time.hour)}:${pad(time.minute)}:00+09:00`;
}

// 가격 하나로만 된 요금 문구만 숫자로 읽는다. 좌석 등급·할인·단위가 붙으면 확실하지 않아 null이다
export function parseEventPrice(event: Pick<EventJsonLdSource, "fee" | "isFree">): string | null {
  const fee = event.fee.trim();

  if (event.isFree) {
    return FREE_FEES.has(fee.replace(/\s+/g, "")) ? "0" : null;
  }

  const won = WON_PRICE.exec(fee);
  if (won) {
    return won[1].replace(/,/g, "");
  }

  const manwon = MANWON_PRICE.exec(fee);
  if (manwon) {
    return String(Number(manwon[1]) * 10000 + Number(manwon[2] ?? 0) * 1000);
  }

  return null;
}

// 원본 링크는 https 절대 주소일 때만 믿는다. http나 깨진 값은 https로 바꿔도 열린다는 보장이 없어 쓰지 않는다
function parseOfficialUrl(detailUrl: string): string | null {
  try {
    const url = new URL(detailUrl.trim());
    return url.protocol === "https:" && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

export function buildEventJsonLd(event: EventJsonLdSource) {
  const venue = event.venue.trim();
  if (!event.title || !event.startDate || !venue || venue === MISSING_VENUE) {
    return null;
  }

  const time = parseTimeText(event.timeText);
  const endDate = event.endDate || event.startDate;
  const price = parseEventPrice(event);
  const organizer = event.organizer.trim();
  const url = absolutePageUrl(`/events/${event.id}`);

  return {
    "@type": "Event",
    name: event.title,
    startDate: toKstDateTime(event.startDate, time.start),
    endDate: toKstDateTime(endDate, time.end),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: venue,
      address: {
        "@type": "PostalAddress",
        ...(event.district.endsWith("구") ? { addressLocality: event.district } : {}),
        addressRegion: "서울특별시",
        addressCountry: "KR",
      },
    },
    // 원본 포스터 주소는 검색엔진이 열지 못해 쓰지 않는다. 이 사이트가 받아 둔 포스터가 없으면 image를 뺀다
    ...(event.posterUrl ? { image: [event.posterUrl] } : {}),
    url,
    description: event.description || event.summary,
    ...(organizer && !UNNAMED_ORGANIZERS.has(organizer)
      ? { organizer: { "@type": "Organization", name: organizer } }
      : {}),
    ...(price === null
      ? {}
      : {
          offers: {
            "@type": "Offer",
            price,
            priceCurrency: "KRW",
            url: parseOfficialUrl(event.detailUrl) ?? url,
          },
        }),
  };
}
