import type { OfficialSource } from "./season-hubs.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

// 행사 상세에 보이는 값만 덮어쓴다. 장소처럼 목록·검색·지도 링크에 보이는 값은 덮지 않는다. 대상은 검색 키워드에도 들어가지만 화면에는 상세에만 보인다.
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

// 수집 파일은 매일 새로 받으므로 고치지 않고, 읽을 때 이 목록을 덮는다. 확인 기록은 docs/works/season_hubs/spec.md 7절.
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
