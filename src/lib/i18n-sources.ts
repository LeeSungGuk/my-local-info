// 번역 도구가 옮길 고정 글 원문 목록. 화면 글자(MESSAGES)와 데이터 파일에 있는 페이지 원문
// (개인정보 표, 구·시즌 허브·상황 안내, 먹거리 안내)을 모은다. 행사·혜택·블로그 같은 항목 원문은 i18n-items.ts에 있다. 데이터 원문은 한국어 원문을 그대로 번역 키로 쓴다(getSourceTranslator).
// 데이터로 만드는 문장(구 페이지 제목, 시즌 허브 안내 문장)은 나올 수 있는 문장을 모두 넣는다.
import {
  getDistrictBySlug,
  getDistrictPageCopy,
  getGuidedDistricts,
  getNeighborDistricts,
  SEOUL_DISTRICTS,
  type District,
  type GuidedDistrict,
} from "./districts.ts";
import { shortDistrictName } from "./district-map.ts";
import { EVENT_FIELD_OVERRIDES, getEventFieldOverrides } from "./event-overrides.ts";
import {
  getAllFoodDistrictEditorials,
  getAllFoodIntents,
  getFoodDistrictEditorialBySlug,
  getFoodIntentsByDistrict,
} from "./food.ts";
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
  getSeasonHubPeriodText,
  getSeasonHubStatuses,
  hasHubDates,
  SEASON_HUB_STATUS_LABELS,
  SEASON_HUBS,
  type SeasonHub,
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

// 행사 데이터 제목에서 찾을 말(eventSearchTerms)은 화면에 나오지 않아 뺀다.
const SEASON_HUB_HIDDEN_KEYS = new Set(["eventSearchTerms"]);

// 허브 한 개의 글 전부: 데이터 글, 기간·지난해 기간, 허브가 가질 수 있는 상태(일정 발표 전이면 진행 전뿐)의 안내 문장
function seasonHubOwnSources(hub: SeasonHub): string[] {
  return [
    ...collectKoreanText(hub, SEASON_HUB_HIDDEN_KEYS),
    getSeasonHubPeriodText(hub.period),
    ...(hub.previousPeriod ? [formatHubPeriod(hub.previousPeriod)] : []),
    ...getSeasonHubStatuses(hub).flatMap((status) => collectKoreanText(getSeasonHubCopy(hub, status))),
  ];
}

// 시즌 허브 글, 상태 이름, 기간, 진행 전·중·후의 안내 문장
export function seasonHubTranslationSources(): string[] {
  return unique([...SEASON_HUBS.flatMap(seasonHubOwnSources), ...Object.values(SEASON_HUB_STATUS_LABELS)]);
}

// 구 페이지가 보여 주는 먹거리 추천 수
export const DISTRICT_FOOD_INTENT_COUNT = 2;

// 아래 페이지별 원문은 외국어판을 만들지 정할 때 쓴다(i18n-pages.ts). 모두 위 묶음 원문 안에 있다.

// 구별 가이드 목록(/districts/): 가이드 구 카드(이름, 한 줄 소개, 요약, 추천 대상, 권역)와 나머지 구 이름
export function districtListPageSources(): string[] {
  return unique(
    collectKoreanText(
      SEOUL_DISTRICTS.map((district) =>
        district.guide
          ? [district.name, district.guide.headline, district.guide.summary, district.guide.bestFor, district.guide.nearbyAreas]
          : [district.name],
      ),
    ),
  );
}

// 구 페이지(/districts/{구}/): 그 구의 글 전부, 이웃 구 이름·소개, 먹거리 추천.
// 시즌 허브 카드는 번역된 카드만 보이므로(SeasonHubLinks) 넣지 않는다.
export function districtPageSources(district: District): string[] {
  return unique([
    ...collectKoreanText(district, new Set(["keywords"])),
    ...Object.values(getDistrictPageCopy(district)),
    ...collectKoreanText(getNeighborDistricts(district).map((neighbor) => [neighbor.name, neighbor.guide?.summary ?? neighbor.intro])),
    ...collectKoreanText(
      getFoodIntentsByDistrict(district.slug)
        .slice(0, DISTRICT_FOOD_INTENT_COUNT)
        .map((intent) => [intent.title, intent.area, intent.description]),
    ),
  ]);
}

// 시즌 허브 페이지(/seasons/{허브}/): 허브 글 전부(진행 전·중·후 안내 포함), 위쪽 상태 칩이 보일 수 있는 상태 이름, 구 이름.
// 아래 다른 허브 카드는 번역된 카드만 보이므로(SeasonHubLinks) 넣지 않는다.
export function seasonHubPageSources(hub: SeasonHub): string[] {
  const districtSlugs = [hub.districtSlug, ...(hub.spots?.items.map((spot) => spot.districtSlug) ?? [])];
  return unique([
    ...seasonHubOwnSources(hub),
    ...getSeasonHubStatuses(hub).map((status) => SEASON_HUB_STATUS_LABELS[status]),
    ...collectKoreanText(districtSlugs.map((slug) => getDistrictBySlug(slug)?.name)),
  ]);
}

// 상황별 안내 글(situations.ts)
export function situationTranslationSources(): string[] {
  return unique(collectKoreanText(getAllSituations()));
}

// 홈 구 지도 타일의 짧은 구 이름("강남"). 구 이름은 구 안내 원문(districtTranslationSources)에 있다.
export function homeMapTranslationSources(): string[] {
  return unique(SEOUL_DISTRICTS.map((district) => shortDistrictName(district.name)));
}

// 홈(/): 상황 안내, 25개 구 이름과 짧은 이름. 행사·혜택·글 카드는 번역된 항목만 보여 주므로 넣지 않는다.
export function homePageSources(): string[] {
  return unique([
    ...situationTranslationSources(),
    ...SEOUL_DISTRICTS.map((district) => district.name),
    ...homeMapTranslationSources(),
  ]);
}

// 통합 검색(/search/): 결과가 없을 때 보여 주는 상황별 가이드 이름. 검색 항목은 번역된 것만 담으므로 넣지 않는다.
export function searchPageSources(): string[] {
  return unique(collectKoreanText(getAllSituations().map((situation) => situation.title)));
}

// 먹거리 페이지의 상황별 추천과 구별 먹거리 안내(food.ts). 지도 검색어는 한국어 지도 검색에 쓰므로 뺀다.
export function foodGuideTranslationSources(): string[] {
  return unique([
    ...collectKoreanText(getAllFoodIntents(), new Set(["searchQuery"])),
    ...collectKoreanText(getAllFoodDistrictEditorials()),
  ]);
}

// 먹거리 페이지(/food/): 상황별 추천과 구별 먹거리 안내 전부, 25개 구 이름. 음식점 후보는 번역된 곳만 보여 주므로 넣지 않는다.
export function foodPageSources(): string[] {
  return unique([...foodGuideTranslationSources(), ...SEOUL_DISTRICTS.map((district) => district.name)]);
}

// 구별 먹거리 페이지가 아래에 보여 주는 다른 가이드 구 수
export const OTHER_FOOD_DISTRICT_COUNT = 4;

export function getOtherFoodDistricts(district: Pick<GuidedDistrict, "slug">): GuidedDistrict[] {
  return getGuidedDistricts()
    .filter((item) => item.slug !== district.slug)
    .slice(0, OTHER_FOOD_DISTRICT_COUNT);
}

// 구별 먹거리 페이지(/districts/{구}/food/): 구 이름·요약, 그 구의 먹거리 해설과 동선별 검색(지도 검색어 제외),
// 표지 권역(해설이 없으면 구 권역 전부), 다른 가이드 구의 이름과 첫 권역
export function districtFoodPageSources(district: GuidedDistrict): string[] {
  const editorial = getFoodDistrictEditorialBySlug(district.slug);
  return unique(
    collectKoreanText([
      district.name,
      district.guide.summary,
      editorial ?? [],
      editorial?.routeHints[0] ? [] : district.guide.nearbyAreas,
      collectKoreanText(getFoodIntentsByDistrict(district.slug), new Set(["searchQuery"])),
      getOtherFoodDistricts(district).map((item) => [item.name, item.guide.nearbyAreas[0]]),
    ]),
  );
}

// 시즌 허브 카드(SeasonHubLinks)가 보이는 허브 이름, 상태, 확정 전 기간의 메모, 일정 발표 전 허브의 안내 문구.
// 외국어판은 이 글이 모두 번역된 카드만 보인다(i18n-view.ts localizeSeasonHubCards). 페이지를 만들지 정할 때는 보지 않는다.
function seasonHubCardPeriodText(period: SeasonHub["period"]): string[] {
  if (!hasHubDates(period)) {
    return [period.text];
  }
  return period.confirmed ? [] : [period.memo];
}

export function seasonHubLinkSources(hubs: readonly SeasonHub[] = SEASON_HUBS): string[] {
  return unique([
    ...hubs.flatMap((hub) => [hub.name, ...seasonHubCardPeriodText(hub.period)]),
    ...Object.values(SEASON_HUB_STATUS_LABELS),
  ]);
}

// 행사 상세에 보이는 공식 값 덮어쓰기의 출처 이름(event-overrides.ts)
export function eventOverrideTranslationSources(eventId?: string): string[] {
  const overrides = eventId === undefined ? EVENT_FIELD_OVERRIDES : getEventFieldOverrides(eventId);
  return unique(collectKoreanText(overrides.map((override) => override.source.label)));
}

export const TRANSLATION_SOURCE_GROUPS: readonly { group: string; sources: () => readonly string[] }[] = [
  { group: "messages", sources: () => Object.values(MESSAGES) },
  { group: "privacy", sources: privacyTranslationSources },
  { group: "districts", sources: districtTranslationSources },
  { group: "seasons", sources: seasonHubTranslationSources },
  { group: "situations", sources: situationTranslationSources },
  { group: "home", sources: homeMapTranslationSources },
  { group: "food-guide", sources: foodGuideTranslationSources },
  { group: "event-overrides", sources: () => eventOverrideTranslationSources() },
];

// 번역 도구가 옮길 고정 글 원문 전체(중복 없음)
export function getTranslationSources(): string[] {
  return unique(TRANSLATION_SOURCE_GROUPS.flatMap(({ sources }) => sources()));
}
