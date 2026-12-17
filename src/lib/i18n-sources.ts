// 번역 도구가 옮길 고정 글 원문 목록. 화면 글자(MESSAGES)와 데이터 파일에 있는 페이지 원문
// (개인정보 표, 구·시즌 허브·상황 안내, 먹거리 안내)을 모은다. 행사·혜택·블로그 같은 항목 원문은 i18n-items.ts에 있다. 데이터 원문은 한국어 원문을 그대로 번역 키로 쓴다(getSourceTranslator).
// 데이터로 만드는 문장(구 페이지 제목, 시즌 허브 안내 문장)은 나올 수 있는 문장을 모두 넣는다.
import { getDistrictPageCopy, SEOUL_DISTRICTS } from "./districts.ts";
import { getAllFoodDistrictEditorials, getAllFoodIntents } from "./food.ts";
import { MESSAGES } from "./i18n-messages.ts";
import {
  GA_CROSS_BORDER_TRANSFER,
  GA_DATA_SHARING_NOTICE,
  GA_PROCESSING_ENTRUSTMENT,
  GA_RETENTION,
} from "./privacy-policy.ts";
import {
  formatHubPeriod,
  getSeasonHubCopy,
  SEASON_HUB_STATUS_LABELS,
  SEASON_HUBS,
  type SeasonHubStatus,
} from "./season-hubs.ts";
import { getAllSituations } from "./situations.ts";

const HANGUL = /[\uAC00-\uD7A3]/;

// 값 안의 한글 글자를 모두 모은다. 주소·슬러그처럼 한글이 없는 값은 빠진다. skipKeys의 키 아래는 보지 않는다.
export function collectKoreanText(value: unknown, skipKeys: ReadonlySet<string> = new Set()): string[] {
  if (typeof value === "string") return HANGUL.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap((item) => collectKoreanText(item, skipKeys));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => (skipKeys.has(key) ? [] : collectKoreanText(item, skipKeys)));
  }
  return [];
}

function unique(sources: readonly string[]): string[] {
  return [...new Set(sources)];
}

// 개인정보처리방침의 국외 이전·위탁 표, 보관 기간, 데이터 공유 설정(privacy-policy.ts).
// 영문 문서 이름처럼 한글이 없는 값은 원문 그대로 보여 주므로 뺀다.
export function privacyTranslationSources(): string[] {
  return unique(
    collectKoreanText([
      ...GA_CROSS_BORDER_TRANSFER.flatMap((item) => [item.label, item.value]),
      ...GA_PROCESSING_ENTRUSTMENT.flatMap((item) => [item.label, item.value, ...(item.link ? [item.link.label] : [])]),
      GA_DATA_SHARING_NOTICE,
      GA_RETENTION,
    ]),
  );
}

// 구 이름, 구 가이드·소개 글, 구 페이지 제목·설명. 검색용 keywords는 화면에 나오지 않아 뺀다.
export function districtTranslationSources(): string[] {
  return unique([
    ...collectKoreanText(SEOUL_DISTRICTS, new Set(["keywords"])),
    ...SEOUL_DISTRICTS.flatMap((district) => Object.values(getDistrictPageCopy(district))),
  ]);
}

const SEASON_HUB_STATUSES = Object.keys(SEASON_HUB_STATUS_LABELS) as SeasonHubStatus[];

// 시즌 허브 글, 상태 이름, 기간, 진행 전·중·후의 안내 문장
export function seasonHubTranslationSources(): string[] {
  return unique([
    ...collectKoreanText(SEASON_HUBS),
    ...Object.values(SEASON_HUB_STATUS_LABELS),
    ...SEASON_HUBS.flatMap((hub) => [
      formatHubPeriod(hub.period),
      ...SEASON_HUB_STATUSES.flatMap((status) => collectKoreanText(getSeasonHubCopy(hub, status))),
    ]),
  ]);
}

// 상황별 안내 글(situations.ts)
export function situationTranslationSources(): string[] {
  return unique(collectKoreanText(getAllSituations()));
}

// 먹거리 페이지의 상황별 추천과 구별 먹거리 안내(food.ts). 지도 검색어는 한국어 지도 검색에 쓰므로 뺀다.
export function foodGuideTranslationSources(): string[] {
  return unique([
    ...collectKoreanText(getAllFoodIntents(), new Set(["searchQuery"])),
    ...collectKoreanText(getAllFoodDistrictEditorials()),
  ]);
}

export const TRANSLATION_SOURCE_GROUPS: readonly { group: string; sources: () => readonly string[] }[] = [
  { group: "messages", sources: () => Object.values(MESSAGES) },
  { group: "privacy", sources: privacyTranslationSources },
  { group: "districts", sources: districtTranslationSources },
  { group: "seasons", sources: seasonHubTranslationSources },
  { group: "situations", sources: situationTranslationSources },
  { group: "food-guide", sources: foodGuideTranslationSources },
];

// 번역 도구가 옮길 고정 글 원문 전체(중복 없음)
export function getTranslationSources(): string[] {
  return unique(TRANSLATION_SOURCE_GROUPS.flatMap(({ sources }) => sources()));
}
