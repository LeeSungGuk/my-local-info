// 통합 검색(/search/)과 홈 검색창의 화면 글자. 한국어판은 지금 화면 글자와 같다.
// 검색 화면과 홈 검색창은 브라우저 화면이라 SEARCH_RESULTS_KEYS, SEARCH_BOX_KEYS의 글자만 받는다. 기본값은 한국어 글자다.
export const SEARCH_MESSAGES = {
  "search.title": "통합 검색",
  "search.metaDescription": "서울시 행사, 혜택, 먹거리, 블로그를 한 번에 검색하세요.",
  "search.heading": "서울 통합 검색",
  "search.loadingTitle": "검색 화면을 준비하는 중입니다.",
  "search.loadingBody": "서울 통합 검색 인덱스를 불러오고 있습니다.",

  "search.boxPlaceholder": "지역, 행사, 가고 싶은 곳",
  "search.clear": "검색어 지우기",
  "search.quickResults": "빠른 검색 결과",

  "search.typeAll": "전체",
  "search.typeEvent": "행사",
  "search.typeBenefit": "혜택",
  "search.typeFood": "먹거리",
  "search.typeBlog": "블로그",
  "search.free": "무료",
  "search.paid": "유료",
  "search.allDistricts": "전체 지역",
  "search.queryLabel": "검색어",
  "search.queryPlaceholder": "성동구 무료 전시, 청년 혜택",
  "search.submit": "이 조건으로 검색",
  "search.typeHeading": "유형",
  "search.districtHeading": "지역",
  "search.activeOnly": "진행 중이거나 현재 참고 가능한 정보만 보기",
  "search.leadWithQuery": "검색 결과를 먼저 보여주고, 필요한 경우 아래 필터로 더 좁힐 수 있습니다.",
  "search.introLine1": "서울의 행사, 혜택, 먹거리와 정보글을",
  "search.introLine2": "한 번에 찾아보세요",
  "search.lead": "검색어 하나로 여러 영역을 함께 살펴보고, 지역과 유형 필터로 더 빠르게 좁힐 수 있습니다.",
  "search.filters": "검색 필터",
  "search.close": "닫기",
  "search.open": "열기",
  "search.currentQuery": "현재 검색어",
  "search.resultsFor": "{query} 검색 결과",
  "search.emptyHeading": "원하는 서울 정보를 바로 찾아보세요",
  "search.description": "행사, 혜택, 먹거리, 블로그를 한 번에 검색합니다. 지역과 유형을 함께 좁히면 더 빨리 찾을 수 있습니다.",
  "search.resultCount": "검색 결과 {count}건",
  "search.summaryQuery": "검색어: {query}",
  "search.summaryNoQuery": "검색어 없음",
  "search.summaryType": "유형: {type}",
  "search.summaryDistrict": "지역: {district}",
  "search.summaryActive": "현재 참고 가능한 정보만",
  "search.summaryAllStates": "모든 상태 포함",
  "search.mobileAllTypes": "전체 유형",
  "search.mobileActive": "현재 정보만",
  "search.mobileAllStates": "전체 상태",
  "search.partial": "모든 단어가 들어간 결과가 없어, 일부 단어가 맞는 결과를 많이 맞은 순서로 보여드립니다.",
  "search.promptTitle": "찾고 싶은 서울 정보를 검색해 보세요.",
  "search.promptExample": "예: 성동구 무료 전시, 청년 혜택, 비 오는 날 실내 코스",
  "search.noResultsTitle": "조건에 맞는 검색 결과가 없습니다.",
  "search.noResultsBody": "검색어를 조금 더 넓게 쓰거나 지역/유형 필터를 풀어보세요.",
  "search.situationsHeading": "상황별 가이드에서 찾아보기",
  "search.mapLink": "카카오맵에서 보기",
  "search.readMore": "자세히 보기",
} as const;

type SearchMessageKey = keyof typeof SEARCH_MESSAGES;

// 홈 검색창(HomeUnifiedSearch)이 받는 글자
export const SEARCH_BOX_KEYS = [
  "search.title",
  "search.boxPlaceholder",
  "search.clear",
  "search.quickResults",
] as const satisfies readonly SearchMessageKey[];

// 검색 화면(SearchResultsView)이 받는 글자
export const SEARCH_RESULTS_KEYS = [
  "search.title",
  "search.typeAll",
  "search.typeEvent",
  "search.typeBenefit",
  "search.typeFood",
  "search.typeBlog",
  "search.allDistricts",
  "search.queryLabel",
  "search.queryPlaceholder",
  "search.submit",
  "search.typeHeading",
  "search.districtHeading",
  "search.activeOnly",
  "search.leadWithQuery",
  "search.introLine1",
  "search.introLine2",
  "search.lead",
  "search.filters",
  "search.close",
  "search.open",
  "search.currentQuery",
  "search.resultsFor",
  "search.emptyHeading",
  "search.description",
  "search.resultCount",
  "search.summaryQuery",
  "search.summaryNoQuery",
  "search.summaryType",
  "search.summaryDistrict",
  "search.summaryActive",
  "search.summaryAllStates",
  "search.mobileAllTypes",
  "search.mobileActive",
  "search.mobileAllStates",
  "search.partial",
  "search.promptTitle",
  "search.promptExample",
  "search.noResultsTitle",
  "search.noResultsBody",
  "search.situationsHeading",
  "search.mapLink",
  "search.readMore",
] as const satisfies readonly SearchMessageKey[];

export type SearchBoxText = Record<(typeof SEARCH_BOX_KEYS)[number], string>;
export type SearchResultsText = Record<(typeof SEARCH_RESULTS_KEYS)[number], string>;

// 한국어 기본 글자 묶음(브라우저 화면의 기본값)
export function pickSearchText<K extends SearchMessageKey>(keys: readonly K[]): Record<K, string> {
  const text: Partial<Record<K, string>> = {};
  for (const key of keys) text[key] = SEARCH_MESSAGES[key];
  return text as Record<K, string>;
}
