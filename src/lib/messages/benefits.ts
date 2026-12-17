// 혜택 목록(/benefits/, /benefits/page/{n}/)의 화면 글자와 목록 쪽 번호 글자. 한국어판은 지금 화면 글자와 같다.
// 혜택 필터(BenefitsCatalog)와 카드(BenefitCardGrid)는 브라우저에서도 그리므로 이 파일만 가져다 쓴다.
export const BENEFITS_MESSAGES = {
  "benefits.metaTitle": "서울시 지원금·혜택",
  "benefits.metaDescription":
    "공공데이터포털 대한민국 공공서비스(혜택) 정보를 기준으로 서울시와 자치구, 서울 공공기관 혜택을 확인하세요.",
  "benefits.eyebrow": "공공데이터포털 지원금·혜택",
  "benefits.headingLine1": "서울 생활에 도움이 되는 혜택을",
  "benefits.headingLine2": "더 편하게 찾아보세요",
  "benefits.introLine1": "일상에 바로 닿는 지원과 생활 혜택만 골라 한곳에 모았습니다.",
  "benefits.introLine2": "분야와 지역을 함께 고르면 나에게 맞는 혜택을 더 빠르게 찾을 수 있습니다.",
  "benefits.quickClosing": "이번 주 마감 혜택",
  "benefits.quickAll": "서울 전체 혜택 보기",
  "benefits.emptyTitle": "혜택 정보를 준비하고 있습니다.",
  "benefits.emptyBody":
    "공공데이터포털 혜택 정보를 다시 받아오면 이곳에 표시됩니다. 그동안 서울 행사나 블로그 글을 둘러보세요.",
  "benefits.emptyEvents": "서울 행사 보기",
  "benefits.emptyBlog": "블로그 보기",
  "benefits.paginationLabel": "혜택 목록 페이지",

  "benefits.viewClosing": "이번 주 마감 혜택",
  "benefits.viewAll": "전체 혜택",
  "benefits.allFields": "전체 분야",
  "benefits.allDistricts": "전체 지역",
  "benefits.loading": "불러오는 중",
  "benefits.count": "{count}건",
  "benefits.filterHeading": "분야와 지역으로 빠르게 보기",
  "benefits.filterIntro": "서울시와 자치구, 서울 공공기관이 제공하는 혜택만 모아두었습니다.",
  "benefits.filterTotal": "전체 {count}건",
  "benefits.currentView": "현재 보기: {view}",
  "benefits.backToAll": "전체로 돌아가기",
  "benefits.fieldLabel": "분야",
  "benefits.regionLabel": "지역",
  "benefits.filterNote": "분야와 지역을 함께 좁히면 생활에 맞는 혜택을 더 빠르게 찾을 수 있습니다.",
  "benefits.loadFailedTitle": "혜택 목록을 불러오지 못했습니다.",
  "benefits.loadFailedBody": "잠시 후 다시 시도해 주세요.",
  "benefits.retry": "다시 불러오기",
  "benefits.loadingTitle": "혜택 목록을 불러오는 중입니다.",
  "benefits.loadingBody": "선택한 조건에 맞는 혜택을 찾고 있습니다.",
  "benefits.noClosingTitle": "이번 주({date}까지) 마감되는 혜택이 없습니다.",
  "benefits.noClosingBody":
    "마감일이 정해진 혜택이 많지 않습니다. 전체 혜택에서 상시 신청할 수 있는 혜택을 확인해 보세요.",
  "benefits.seeAll": "전체 혜택 보기",
  "benefits.noMatchTitle": "선택한 조건에 맞는 혜택이 없습니다.",
  "benefits.noMatchBody": "다른 분야나 지역을 선택해 주세요.",
  "benefits.showMore": "혜택 더 보기",
  "benefits.mobileFilter": "혜택 필터",
  "benefits.close": "닫기",
  "benefits.open": "열기",

  "benefits.applyPeriod": "신청 기간",
  "benefits.receptionAgency": "접수 기관",
  "benefits.readMore": "자세히 보기",

  "list.prev": "이전",
  "list.next": "다음",
  "list.pageLabel": "{page}페이지",
  "list.metaPageTitle": "{title} {page}페이지",
  "list.metaPageDescription": "{description} ({page}페이지)",
} as const;

export type BenefitsMessageKey = keyof typeof BENEFITS_MESSAGES;

// 혜택 카드가 쓰는 글자
export const BENEFIT_CARD_KEYS = [
  "benefits.applyPeriod",
  "benefits.receptionAgency",
  "benefits.readMore",
] as const satisfies readonly BenefitsMessageKey[];

// 혜택 필터가 브라우저에서 쓰는 글자(카드 글자 포함). 외국어판은 서버가 이 키를 번역해 넘긴다.
export const BENEFITS_CATALOG_KEYS = [
  ...BENEFIT_CARD_KEYS,
  "benefits.viewClosing",
  "benefits.viewAll",
  "benefits.allFields",
  "benefits.allDistricts",
  "benefits.loading",
  "benefits.count",
  "benefits.filterHeading",
  "benefits.filterIntro",
  "benefits.filterTotal",
  "benefits.currentView",
  "benefits.backToAll",
  "benefits.fieldLabel",
  "benefits.regionLabel",
  "benefits.filterNote",
  "benefits.loadFailedTitle",
  "benefits.loadFailedBody",
  "benefits.retry",
  "benefits.loadingTitle",
  "benefits.loadingBody",
  "benefits.noClosingTitle",
  "benefits.noClosingBody",
  "benefits.seeAll",
  "benefits.noMatchTitle",
  "benefits.noMatchBody",
  "benefits.showMore",
  "benefits.mobileFilter",
  "benefits.close",
  "benefits.open",
] as const satisfies readonly BenefitsMessageKey[];

export type BenefitCardText = Record<(typeof BENEFIT_CARD_KEYS)[number], string>;
export type BenefitsCatalogText = Record<(typeof BENEFITS_CATALOG_KEYS)[number], string>;
