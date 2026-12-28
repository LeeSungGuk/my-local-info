import type { OfficialSource } from "./season-hubs.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

// 행사 상세에 보이는 값만 덮어쓴다. 운영 시간은 이번 주말 페이지(weekend.ts)에도 보여 그곳도 이 목록을 읽는다.
// 장소처럼 목록·검색·지도 링크에 보이는 값은 덮지 않는다. 대상은 검색 키워드에도 들어가지만 화면에는 상세에만 보인다.
export type OverridableEventField = "timeText" | "inquiry" | "target";

export interface EventFieldOverride {
  eventId: string;
  field: OverridableEventField;
  // 덮어쓰기를 적을 때 수집 데이터에 있던 값. 원본이 바뀌면 빌드 로그로 알린다.
  collected: string;
  official: string;
  source: OfficialSource;
  checkedAt: string;
}

type OverridableEvent = Pick<SeoulEventSummary, "id" | OverridableEventField>;

// 수집 파일은 매일 새로 받으므로 고치지 않고, 읽을 때 이 목록을 덮는다. 확인 기록은 docs/works/season_hubs/spec.md 8절.
export const EVENT_FIELD_OVERRIDES: readonly EventFieldOverride[] = [
  {
    eventId: "seoul-event-159958",
    field: "timeText",
    collected: "18:00 ~ 23:00",
    official: "매일 18:00~23:00. 12월 31일은 다음 날 01:00까지",
    source: { label: "서울빛초롱축제 FAQ", url: "https://www.stolantern.com/posts/5?menuId=22" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-159958",
    field: "inquiry",
    collected: "02-3788-8168",
    official: "일반 문의 02-120",
    source: { label: "서울빛초롱축제 오시는 길", url: "https://www.stolantern.com/itc/lantern/location?menuId=3" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-159960",
    field: "timeText",
    collected: "(일-목) 17:30~22:00 / (금-토) 17:30~22:30",
    official: "일~목 17:30~22:00, 금~토 17:30~22:30. 12월 31일(목)은 다음 날 00:30까지",
    source: { label: "광화문 마켓 소개", url: "https://www.stolantern.com/itc/market/about?menuId=8" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-159960",
    field: "inquiry",
    collected: "02-3788-8168",
    official: "일반 문의 02-120",
    source: { label: "광화문 마켓 소개", url: "https://www.stolantern.com/itc/market/about?menuId=8" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-159961",
    field: "timeText",
    collected: "10:00~21:30 (금,토 ~24:30)",
    official: "일~목 10:00~21:30, 금·토 10:00~다음 날 00:30. 12월 24일, 12월 31일은 다음 날 01:00까지",
    source: { label: "내 손안에 서울 2026-12-01", url: "https://mediahub.seoul.go.kr/archives/2020215" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-159961",
    field: "target",
    collected: "누구나",
    official: "2020년생 및 이전 출생자",
    source: { label: "내 손안에 서울 2026-12-01", url: "https://mediahub.seoul.go.kr/archives/2020215" },
    checkedAt: "2026-12-05",
  },
  {
    eventId: "seoul-event-157363",
    field: "timeText",
    collected: "[2-11월] 화-일 10:00~20:00 / [3-10월] 화-금 10:00~21:00 / 주말·공휴일 10:00~22:00",
    official: "노들섬 공지에 따라 12월 14일부터 실내 공간 출입 제한. 방문 전 문의",
    source: {
      label: "노들섬 공지 2026-11-27",
      url: "https://nodeul.org/%ec%95%88%eb%82%b4-%eb%85%b8%eb%93%a4%ec%84%ac-%ec%9d%bc%eb%b6%80-%ea%b3%b5%ea%b0%84-%ec%9d%b4%ec%9a%a9-%ec%a0%9c%ed%95%9c-%ec%95%88%eb%82%b4-12-14%ec%9b%94/",
    },
    checkedAt: "2026-12-21",
  },
];

export function getEventFieldOverrides(
  eventId: string,
  overrides: readonly EventFieldOverride[] = EVENT_FIELD_OVERRIDES,
): EventFieldOverride[] {
  return overrides.filter((override) => override.eventId === eventId);
}

export function applyEventFieldOverrides<T extends OverridableEvent>(
  event: T,
  overrides: readonly EventFieldOverride[] = EVENT_FIELD_OVERRIDES,
): T {
  const own = getEventFieldOverrides(event.id, overrides);
  if (own.length === 0) {
    return event;
  }
  return { ...event, ...Object.fromEntries(own.map((override) => [override.field, override.official])) };
}

export type EventOverrideNoticeKind = "event-missing" | "collected-matches-official" | "collected-changed";

export interface EventOverrideNotice {
  kind: EventOverrideNoticeKind;
  override: EventFieldOverride;
  current?: string;
}

// 수집 값이 공식 값과 같아졌거나, 적어 둔 수집 값과 달라졌거나, 상세 페이지가 없어진 덮어쓰기를 찾는다.
export function findEventOverrideNotices(
  events: readonly OverridableEvent[],
  overrides: readonly EventFieldOverride[] = EVENT_FIELD_OVERRIDES,
): EventOverrideNotice[] {
  const byId = new Map(events.map((event) => [event.id, event]));

  return overrides.flatMap((override): EventOverrideNotice[] => {
    const event = byId.get(override.eventId);
    if (!event) {
      return [{ kind: "event-missing", override }];
    }

    const current = event[override.field].trim();
    if (current === override.official.trim()) {
      return [{ kind: "collected-matches-official", override, current }];
    }
    if (current !== override.collected.trim()) {
      return [{ kind: "collected-changed", override, current }];
    }
    return [];
  });
}

export function formatEventOverrideNotice({ kind, override, current }: EventOverrideNotice) {
  const target = `${override.eventId} ${override.field}`;
  switch (kind) {
    case "event-missing":
      return `${target}: 행사 상세가 없어(끝났거나 수집에서 빠짐) 덮어쓰기를 쓰지 않습니다. 지워도 됩니다.`;
    case "collected-matches-official":
      return `${target}: 수집 값이 공식 값과 같아졌습니다("${current}"). 덮어쓰기를 지워도 됩니다.`;
    case "collected-changed":
      return `${target}: 수집 원본이 "${override.collected}"에서 "${current}"(으)로 바뀌었습니다. 공식 값을 다시 확인해 주세요.`;
  }
}

// 행사 설명처럼 기관이 자유롭게 쓰는 칸. 서울 열린데이터의 ETC_DESC·PROGRAM·PLAYER에서 온다.
export const EVENT_FREE_TEXT_FIELDS = ["description", "program", "performer"] as const;
export type RemovableEventField = (typeof EVENT_FREE_TEXT_FIELDS)[number];

export interface EventTextRemoval {
  eventId: string;
  field: RemovableEventField;
  // 수집 원본에 있는 그대로의 문장. 이 글과 똑같은 부분만 지운다.
  text: string;
  reason: string;
  checkedAt: string;
}

type RemovableEvent = { id: string } & { [Field in RemovableEventField]?: unknown };

// 행사 안내가 아닌 문장(등록 기관이 서울시 담당자에게 남긴 게시 관리 요청 등)을 읽을 때 지운다. 수집 파일은 고치지 않는다.
// 칸의 나머지 글은 그대로 둔다. 원본에서 문장이 사라지거나 행사가 끝나면 빌드 로그로 알린다. 확인 기록은 docs/seoul-event-fetch-workflow.md "행사 설명의 관리 요청 문장 지우기".
export const EVENT_TEXT_REMOVALS: readonly EventTextRemoval[] = [
  {
    eventId: "seoul-event-158747",
    field: "description",
    text: "기존 DDP 건축투어(https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=156552&menuNo=200110) 삭제해주시고, 새로 업로드 부탁드립니다.",
    reason: "등록 기관이 남긴 게시 관리 요청. 서울문화포털 행사 페이지에는 없고 열린데이터 ETC_DESC에만 있다.",
    checkedAt: "2026-12-18",
  },
];

// 문장을 지우고 그 자리 앞뒤의 빈칸을 한 칸으로 줄인다. 다른 곳의 줄바꿈과 빈칸은 그대로 둔다.
function withoutText(value: string, text: string): string {
  return value
    .split(text)
    .reduce((left, right) => {
      const before = left.replace(/[ \t]+$/, "");
      const after = right.replace(/^[ \t]+/, "");
      const joiner = before && after && !before.endsWith("\n") && !after.startsWith("\n") ? " " : "";
      return before + joiner + after;
    })
    .trim();
}

export function applyEventTextRemovals<T extends RemovableEvent>(
  event: T,
  removals: readonly EventTextRemoval[] = EVENT_TEXT_REMOVALS,
): T {
  const own = removals.filter((removal) => removal.eventId === event.id);
  if (own.length === 0) {
    return event;
  }
  const next = { ...event };
  for (const { field, text } of own) {
    const value = next[field];
    if (typeof value === "string" && value.includes(text)) {
      next[field] = withoutText(value, text) as T[RemovableEventField];
    }
  }
  return next;
}

export type EventTextRemovalNoticeKind = "event-missing" | "text-gone";

export interface EventTextRemovalNotice {
  kind: EventTextRemovalNoticeKind;
  removal: EventTextRemoval;
}

// 행사 상세가 없어졌거나 지울 문장이 수집 원본에서 사라진 규칙을 찾는다.
export function findEventTextRemovalNotices(
  events: readonly RemovableEvent[],
  removals: readonly EventTextRemoval[] = EVENT_TEXT_REMOVALS,
): EventTextRemovalNotice[] {
  const byId = new Map(events.map((event) => [event.id, event]));

  return removals.flatMap((removal): EventTextRemovalNotice[] => {
    const event = byId.get(removal.eventId);
    if (!event) {
      return [{ kind: "event-missing", removal }];
    }
    const value = event[removal.field];
    return typeof value === "string" && value.includes(removal.text) ? [] : [{ kind: "text-gone", removal }];
  });
}

export function formatEventTextRemovalNotice({ kind, removal }: EventTextRemovalNotice) {
  const target = `${removal.eventId} ${removal.field}`;
  switch (kind) {
    case "event-missing":
      return `${target}: 행사 상세가 없어(끝났거나 수집에서 빠짐) 문장 지우기를 쓰지 않습니다. 지워도 됩니다.`;
    case "text-gone":
      return `${target}: 수집 원본에 지울 문장이 없습니다. 원본이 바뀌었으니 문장 지우기를 지우거나 새 문장으로 고쳐 주세요.`;
  }
}

// 등록 기관이 담당자에게 남긴 관리 요청으로 보이는 말. "사전 신청 부탁드립니다", "SNS에 올려주세요" 같은 안내는 걸리지 않게 좁게 둔다.
const ADMIN_REQUEST_PATTERNS = [
  /삭제\s*(?:해|하여)\s*주/,
  /삭제\s*(?:부탁|요청)/,
  /새로\s*업로드/,
  /업로드\s*(?:(?:해|하여)\s*주|부탁)/,
  /수정\s*부탁/,
  /기존\s*(?:게시물|게시글)/,
  /담당자\s*님/,
];

export interface SuspectedAdminRequest {
  eventId: string;
  field: RemovableEventField;
  sentence: string;
}

function splitSentences(value: string): string[] {
  return value
    .split(/\n+|(?<=[.!?。])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

// 문장 지우기를 적용한 뒤에도 남은 관리 요청 같은 문장. 빌드 로그로 알리기만 하고 지우지 않는다.
export function findSuspectedAdminRequests(
  events: readonly RemovableEvent[],
  removals: readonly EventTextRemoval[] = EVENT_TEXT_REMOVALS,
): SuspectedAdminRequest[] {
  return events.flatMap((collected) => {
    const event = applyEventTextRemovals(collected, removals);
    return EVENT_FREE_TEXT_FIELDS.flatMap((field) => {
      const value = event[field];
      if (typeof value !== "string") {
        return [];
      }
      return splitSentences(value)
        .filter((sentence) => ADMIN_REQUEST_PATTERNS.some((pattern) => pattern.test(sentence)))
        .map((sentence) => ({ eventId: event.id, field, sentence }));
    });
  });
}

function excerpt(text: string, limit = 160) {
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

export function formatSuspectedAdminRequest({ eventId, field, sentence }: SuspectedAdminRequest) {
  return `${eventId} ${field}: 관리 요청 글로 보이는 문장이 있습니다. 행사 안내가 아니면 문장 지우기(EVENT_TEXT_REMOVALS)에 넣어 주세요: "${excerpt(sentence)}"`;
}

export function formatEventTextRemoval({ eventId, field, text }: EventTextRemoval) {
  return `${eventId} ${field}: 문장을 지우고 보여 줍니다: "${excerpt(text)}"`;
}
