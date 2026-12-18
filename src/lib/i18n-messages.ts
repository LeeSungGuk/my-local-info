// 화면 글자 원문(한국어). 키는 화면 위치를 나타내고 값은 번역의 원문이다.
// 번역은 원문 글자를 기준으로 저장하므로(i18n-store.ts) 원문을 고치면 그 문장은 다시 번역해야 한다.
// 접두사(chrome., nav. 등)로 묶어 페이지 종류마다 필요한 글자를 고른다(i18n-pages.ts).
// 고정 페이지의 글자는 페이지마다 messages/ 아래 파일에 두고 여기서 합친다.
// 글 안의 링크·날짜 같은 값은 "{email}"처럼 자리 표시로 쓰고 fillMessage로 채운다. 번역문도 같은 자리 표시를 지켜야 한다.
// 사이트 이름은 번역하지 않는다. 언어마다 i18n-locales.ts의 siteName에 고정한다(getSiteName).
import { BENEFITS_MESSAGES } from "./messages/benefits.ts";
import { BLOG_MESSAGES } from "./messages/blog.ts";
import { CARD_MESSAGES } from "./messages/cards.ts";
import { CONTACT_MESSAGES } from "./messages/contact.ts";
import { DISCLOSURE_MESSAGES } from "./messages/disclosure.ts";
import { DISTRICTS_MESSAGES } from "./messages/districts.ts";
import { EVENTS_MESSAGES } from "./messages/events.ts";
import { FOOD_MESSAGES } from "./messages/food.ts";
import { HOME_MESSAGES } from "./messages/home.ts";
import { NOTICE_MESSAGES } from "./messages/notice.ts";
import { PRIVACY_MESSAGES } from "./messages/privacy.ts";
import { SEARCH_MESSAGES } from "./messages/search.ts";
import { SEASON_MESSAGES } from "./messages/seasons.ts";
import { SITUATION_MESSAGES } from "./messages/situations.ts";

export const MESSAGES = {
  "site.homeTitle": "서울시티 | 서울 상황별 나들이 가이드",
  "site.homeDescription":
    "아이와 갈 곳, 비 오는 날, 무료·저비용 코스처럼 상황별로 서울 나들이 장소와 공식 정보를 정리합니다.",

  "chrome.homeAria": "서울시티 홈",
  "chrome.skipToContent": "본문 바로가기",
  "chrome.mainMenu": "주요 메뉴",
  "chrome.mobileMenu": "모바일 메뉴",
  "chrome.menuOpen": "메뉴 열기",
  "chrome.menuClose": "메뉴 닫기",
  "chrome.browseSeoul": "서울 둘러보기",

  "nav.home": "홈",
  "nav.situations": "상황별 코스",
  "nav.districts": "구별 가이드",
  "nav.food": "먹거리",
  "nav.events": "행사/축제",
  "nav.benefits": "지원금/혜택",
  "nav.blog": "블로그",
  "nav.about": "소개",
  "nav.search": "통합 검색",
  "nav.notice": "서비스 안내",
  "nav.privacy": "개인정보처리방침",
  "nav.disclosure": "광고·분석 고지",
  "nav.contact": "문의 및 정정 요청",

  "footer.taglineLine1": "익숙한 서울에서,",
  "footer.taglineLine2": "새로운 하루를 발견하는 시간.",
  "footer.description": "서울의 행사, 혜택, 생활형 정보글을 공공데이터 중심으로 정리하는 서울 로컬 정보 서비스입니다.",
  "footer.browse": "둘러보기",
  "footer.info": "안내",
  "footer.copyright": "© 2026 서울시티. 공공데이터 기반 서울 로컬 정보 서비스.",
  "footer.seoulOpenData": "서울 열린데이터광장 ↗",
  "footer.publicDataPortal": "공공데이터포털 ↗",

  "language.menuButton": "언어 바꾸기",
  "language.chooserTitle": "언어를 선택하세요",
  "language.chooserNote": "선택한 언어는 이 브라우저에 저장됩니다. 언어는 화면 위 메뉴에서 언제든 바꿀 수 있습니다.",
  "language.close": "닫기",

  "about.metaTitle": "소개",
  "about.metaDescription": "서울 나들이, 산책, 가족 외출, 무료·저비용 코스 선택을 돕는 사이트 운영 목적을 안내합니다.",
  "about.eyebrow": "소개",
  "about.heading": "서울 나들이 코스를 상황에 맞게 고를 수 있도록 정리합니다",
  "about.purposeTitle": "운영 목적",
  "about.purposeBody":
    "이 사이트는 서울에서 아이와 갈 곳, 산책하기 좋은 곳, 비 오는 날 들를 곳, 무료·저비용 코스를 더 쉽게 고를 수 있도록 돕기 위해 운영됩니다. 흩어져 있는 공식 정보와 생활형 콘텐츠를 함께 정리해, 지금 상황에 맞는 선택지를 빠르게 비교할 수 있게 하는 것을 목표로 합니다.",
  "about.sourcesTitle": "데이터 출처",
  "about.sourcesBody":
    "주요 데이터는 서울 열린데이터광장, 공공데이터포털, 각 공공기관이 공개한 공식 자료를 바탕으로 정리합니다. 각 상세 페이지와 콘텐츠 하단에는 가능한 범위에서 원문 링크와 기준 시점을 함께 표시해, 사용자가 필요한 경우 공식 안내로 바로 확인할 수 있도록 합니다.",
  "about.methodTitle": "콘텐츠 생성 방식",
  "about.methodBody":
    "일부 블로그 콘텐츠는 공식 자료, 공개 데이터, 서울 생활형 주제를 바탕으로 AI를 활용해 초안을 구성합니다. AI가 작성한 요약은 실제 운영 시간, 요금, 예약 조건, 신청 기준의 변동을 모두 보장하지 않으므로 방문이나 신청 전에는 반드시 공식 원문을 다시 확인해야 합니다.",

  ...BENEFITS_MESSAGES,
  ...BLOG_MESSAGES,
  ...CARD_MESSAGES,
  ...CONTACT_MESSAGES,
  ...DISCLOSURE_MESSAGES,
  ...DISTRICTS_MESSAGES,
  ...EVENTS_MESSAGES,
  ...FOOD_MESSAGES,
  ...HOME_MESSAGES,
  ...NOTICE_MESSAGES,
  ...PRIVACY_MESSAGES,
  ...SEARCH_MESSAGES,
  ...SEASON_MESSAGES,
  ...SITUATION_MESSAGES,
} as const;

export type MessageKey = keyof typeof MESSAGES;

export function messageKeysWithPrefixes(prefixes: readonly string[]): MessageKey[] {
  return (Object.keys(MESSAGES) as MessageKey[]).filter((key) => prefixes.some((prefix) => key.startsWith(prefix)));
}

export { fillMessage, formatMessage, messagePlaceholders } from "./i18n-format.ts";
