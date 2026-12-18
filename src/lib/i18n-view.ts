// 페이지 화면(View)이 쓰는 언어별 도구. 한국어판과 외국어판이 같은 화면을 그리고, 한국어는 지금 화면과 같은 값을 쓴다.
// 행사·혜택·글 같은 항목은 화면에 보이는 칸이 모두 번역된 것만 외국어판 목록에 남긴다(번역된 항목만 보여 준다).
import { formatBenefitDeadline, getBenefitHighlight, type BenefitHighlightShape } from "./benefit-utils.ts";
import { getBlogCardTitle } from "./blog-card-title.ts";
import { isMeaningfulFactValue } from "./detail-facts.ts";
import { formatLocaleEventPeriod } from "./i18n-dates.ts";
import type { FoodDistrictEditorial, FoodIntent, FoodPlace } from "./food.ts";
import {
  BENEFIT_CARD_TEXT_FIELDS,
  EVENT_CARD_TEXT_FIELDS,
  shownBenefitCardFields,
  shownEventCardFields,
  shownFoodPlaceFields,
} from "./i18n-items.ts";
import { DEFAULT_LOCALE, getSiteLocale } from "./i18n-locales.ts";
import { getForeignPages, localizedHref, type ForeignPage } from "./i18n-pages.ts";
import type { MessageKey } from "./i18n-messages.ts";
import { getSourceTranslator, getTranslator, hasTranslations, translateText, type Translate } from "./i18n-store.ts";
import { seasonHubLinkSources } from "./i18n-sources.ts";
import type { SeasonHub } from "./season-hubs.ts";
import type { Post } from "./posts.ts";

export interface LocaleView {
  localeCode: string;
  langTag: string;
  isKorean: boolean;
  t: Translate;
  // 데이터의 한국어 원문을 번역한다. 외국어 페이지는 쓰는 원문이 모두 번역됐을 때만 만들므로(i18n-pages.ts) 보통 번역이 있다.
  ts: (source: string) => string;
  // 이 언어판이 있으면 그 주소, 없으면 한국어 주소
  href: (koreanHref: string) => string;
}

export function getLocaleView(localeCode: string, pages: ForeignPage[] = getForeignPages()): LocaleView {
  const isKorean = localeCode === DEFAULT_LOCALE;
  return {
    localeCode,
    langTag: getSiteLocale(localeCode)?.langTag ?? localeCode,
    isKorean,
    t: getTranslator(localeCode),
    ts: isKorean ? (source) => source : getSourceTranslator(localeCode),
    href: (koreanHref) => localizedHref(localeCode, koreanHref, pages),
  };
}

// 통합 검색 링크. 그 언어의 검색이 있으면 번역된 검색어로 그 언어 검색에, 없으면 한국어 검색어로 한국어 검색에 간다.
// 외국어 검색은 번역된 글에서, 한국어 검색은 한국어 글에서 찾기 때문이다.
export function localizedSearchHref(L: LocaleView, koreanQuery: string, translatedQuery = L.ts(koreanQuery)): string {
  const searchPath = L.href("/search");
  const query = !L.isKorean && searchPath !== "/search" ? translatedQuery : koreanQuery;
  return `${searchPath}?q=${encodeURIComponent(query)}`;
}

const HANGUL = /[\uAC00-\uD7A3]/;
const MISSING = Symbol("missing");

// 한글이 있는 글은 번역으로 바꾸고, 한글이 없는 글(주소, 숫자, 영문 이름)은 그대로 둔다.
function translateValue(localeCode: string, value: unknown): unknown {
  if (typeof value === "string") {
    return HANGUL.test(value) ? (translateText(localeCode, value) ?? MISSING) : value;
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => translateValue(localeCode, item));
    return items.includes(MISSING) ? MISSING : items;
  }
  return value;
}

// 항목의 칸을 이 언어로 바꾼 복사본. 한글이 있는 칸 중 하나라도 번역이 없으면 null이다. 한국어는 항목 그대로다.
export function localizeFields<T extends object>(localeCode: string, item: T, fields: readonly (keyof T)[]): T | null {
  if (localeCode === DEFAULT_LOCALE) return item;
  const localized = { ...item };
  for (const field of fields) {
    const value = translateValue(localeCode, item[field]);
    if (value === MISSING) return null;
    localized[field] = value as T[keyof T];
  }
  return localized;
}

export function localizeItems<T extends object>(localeCode: string, items: readonly T[], fields: readonly (keyof T)[]): T[] {
  return items.flatMap((item) => localizeFields(localeCode, item, fields) ?? []);
}

// 화면 카드가 보여 주는 칸. 번역 원문 목록(i18n-items.ts)이 이 칸을 모두 담는다.
// 카드에 보이지 않는 칸은 번역이 없어도 항목을 빼지 않도록 여기 넣지 않는다.
export const EVENT_CARD_FIELDS = ["title", "category", "district", "venue"] as const;
export const BENEFIT_CARD_FIELDS = ["title", "field", "district", "deadlineText"] as const;
export const POST_CARD_FIELDS = ["title", "summary", "category"] as const;
// 표지 그림이 있는 글 카드는 그림 설명도 보여 준다.
export const POST_COVER_CARD_FIELDS = [...POST_CARD_FIELDS, "coverAlt"] as const;

// 블로그 카드(목록)가 보여 주는 칸. 카드 제목은 getBlogCardTitle 값을 cardTitle에 넣어 둔다(i18n-items.ts postCardSources).
export const POST_LIST_CARD_FIELDS = ["cardTitle", "summary", "category", "tags"] as const;
// 글 페이지 아래 관련 글 카드는 카드 제목과 요약만 보여 준다.
export const RELATED_POST_CARD_FIELDS = ["cardTitle", "summary"] as const;

export type PostCard<T extends Post = Post> = T & { cardTitle: string };

// 블로그 카드 목록. 한국어는 글 그대로(카드 제목만 채움)이고, 외국어는 보이는 칸이 모두 번역된 글만 순서대로 남긴다.
export function localizePostCards<T extends Post>(
  localeCode: string,
  posts: readonly T[],
  fields: readonly (keyof PostCard<T>)[] = POST_LIST_CARD_FIELDS,
): PostCard<T>[] {
  return localizeItems(
    localeCode,
    posts.map((post) => ({ ...post, cardTitle: getBlogCardTitle(post) })),
    fields,
  );
}

// 시즌 허브 카드. 한국어는 그대로이고, 외국어는 카드 글(이름, 상태, 기간 메모나 안내 문구)이 모두 번역된 허브만 남긴다.
// 새 허브의 번역이 아직 없어도 카드를 보이는 페이지(행사 목록, 구, 다른 허브)의 외국어판은 그대로 만든다(i18n-pages.ts).
export function localizeSeasonHubCards<T extends SeasonHub>(localeCode: string, hubs: readonly T[]): T[] {
  if (localeCode === DEFAULT_LOCALE) return [...hubs];
  return hubs.filter((hub) => hasTranslations(localeCode, seasonHubLinkSources([hub])));
}

// 먹거리 장소 카드. 보이는 칸만 번역을 본다(i18n-items.ts shownFoodPlaceFields). 지도 검색은 한국어 원문 주소로 한다.
export function localizeFoodPlace(localeCode: string, place: FoodPlace): FoodPlace | null {
  return localizeFields(localeCode, place, shownFoodPlaceFields(place));
}

// 번역된 먹거리 장소(원래 id → 번역한 장소). 외국어판은 이 장소들만 같은 기준으로 다시 골라 보여 준다. 한국어는 null이다.
export function localizeFoodPlaces(localeCode: string, places: readonly FoodPlace[]): Map<string, FoodPlace> | null {
  if (localeCode === DEFAULT_LOCALE) return null;
  return new Map(
    places.flatMap((place) => {
      const localized = localizeFoodPlace(localeCode, place);
      return localized ? [[place.id, localized] as const] : [];
    }),
  );
}

// 동선별 식사 검색 카드. 지도 검색어(searchQuery)는 한국어 그대로 둔다.
export const FOOD_INTENT_FIELDS = ["category", "districtName", "title", "area", "description", "bestFor"] as const satisfies readonly (keyof FoodIntent)[];
export const FOOD_EDITORIAL_FIELDS = ["districtName", "title", "description", "routeHints"] as const satisfies readonly (keyof FoodDistrictEditorial)[];

// 상시 신청 혜택의 카드는 마감 글 대신 "상시신청" 문구를 보여 주므로 마감 글은 보지 않는다.
export function benefitDeadlineFields<F extends string>(fields: readonly F[], benefit: { isAlwaysOpen: boolean }): readonly F[] {
  return benefit.isAlwaysOpen ? fields.filter((field) => field !== "deadlineText") : fields;
}

// 혜택 카드의 한 줄 소개까지 번역한 카드. 소개가 비면 빈 글이다.
export function localizeBenefitCard<
  T extends BenefitHighlightShape & Record<(typeof BENEFIT_CARD_FIELDS)[number], string> & { isAlwaysOpen: boolean },
>(localeCode: string, benefit: T): (T & { highlight: string }) | null {
  const localized = localizeFields(localeCode, benefit, benefitDeadlineFields(BENEFIT_CARD_FIELDS, benefit));
  if (!localized) return null;
  const highlight = translateValue(localeCode, getBenefitHighlight(benefit));
  return highlight === MISSING ? null : { ...localized, highlight: highlight as string };
}

// 브라우저 화면(필터)에 넘길 화면 글자 묶음. 키마다 이 언어의 글자다.
export function pickMessages<K extends MessageKey>(t: Translate, keys: readonly K[]): Record<K, string> {
  return Object.fromEntries(keys.map((key) => [key, t(key)])) as Record<K, string>;
}

// 행사 목록 카드가 보여 주는 칸(i18n-items.ts). 구는 필터 값이므로 한국어로 두고, 화면에 보일 이름은 districtLabel에 둔다.
export const EVENT_LIST_FIELDS = EVENT_CARD_TEXT_FIELDS;

export interface LocalizedEventListItem {
  // 그 언어의 행사 상세가 있으면 그 주소, 없으면 한국어 상세 주소
  href: string;
  districtLabel: string;
  // 실내 추천은 한국어 원문의 낱말로 고르므로 번역 전에 정해 둔다.
  isIndoor: boolean;
  periodText: string;
}

type EventListSource = Record<(typeof EVENT_LIST_FIELDS)[number], string> & {
  startDate: string;
  endDate: string;
  isFree: boolean;
};

// 무료 행사의 카드는 요금 대신 "무료" 글자를 보여 주므로 요금 칸은 보지 않고 비운다(shownEventCardFields).
export function localizeEventListItem<T extends EventListSource>(
  localeCode: string,
  event: T,
  extras: { href: string; isIndoor: boolean; noSchedule: string },
): (T & LocalizedEventListItem) | null {
  const localized = localizeFields(localeCode, event, shownEventCardFields(event));
  if (!localized) return null;
  return {
    ...localized,
    fee: event.isFree ? "" : localized.fee,
    district: event.district,
    href: extras.href,
    districtLabel: localized.district,
    isIndoor: extras.isIndoor,
    periodText: formatLocaleEventPeriod(localeCode, event, extras.noSchedule),
  };
}

// 혜택 목록 카드가 보여 주는 칸(i18n-items.ts의 BENEFIT_CARD_TEXT_FIELDS와 한 줄 소개). 분야·구는 필터 값이므로 한국어로 둔다.
export const BENEFIT_LIST_FIELDS = BENEFIT_CARD_TEXT_FIELDS;

type BenefitListSource = BenefitHighlightShape &
  Record<(typeof BENEFIT_LIST_FIELDS)[number], string> & {
    id: string;
    isAlwaysOpen: boolean;
    deadlineSortKey: string;
  };

// 외국어판 혜택 카드. 화면에 보일 글은 모두 번역했고, 필터·마감 판정에 쓰는 값은 원문 그대로다.
export interface LocalizedBenefitCard {
  id: string;
  title: string;
  field: string;
  district: string;
  fieldLabel: string;
  districtLabel: string;
  provider: string;
  receptionAgency: string;
  highlight: string;
  deadlineLabel: string;
  isAlwaysOpen: boolean;
  deadlineSortKey: string;
}

export function localizeBenefitListItem(
  localeCode: string,
  benefit: BenefitListSource,
  deadlineLabels: { alwaysOpen: string; checkDetail: string },
): LocalizedBenefitCard | null {
  // 카드에 보이는 칸만 본다: 상시 신청이면 마감 글, 숨기는 접수 기관 값은 번역이 없어도 된다(shownBenefitCardFields).
  const localized = localizeFields(localeCode, benefit, shownBenefitCardFields(benefit));
  if (!localized) return null;
  const highlight = translateValue(localeCode, getBenefitHighlight(benefit));
  if (highlight === MISSING) return null;
  return {
    id: benefit.id,
    title: localized.title,
    field: benefit.field,
    district: benefit.district,
    fieldLabel: localized.field,
    districtLabel: localized.district,
    provider: localized.provider,
    // 접수 기관이 "정보 없음" 같은 값이면 카드가 칸을 숨긴다. 숨길지는 원문으로 정한다.
    receptionAgency: isMeaningfulFactValue(benefit.receptionAgency) ? localized.receptionAgency : "",
    highlight: highlight as string,
    deadlineLabel: formatBenefitDeadline(localized, deadlineLabels),
    isAlwaysOpen: benefit.isAlwaysOpen,
    deadlineSortKey: benefit.deadlineSortKey,
  };
}

// 외국어판 혜택 목록(목록 페이지와 브라우저 필터가 받는 파일). 번역된 혜택만 원래 순서대로 남긴다.
export function localizeBenefitList(L: LocaleView, benefits: readonly BenefitListSource[]): LocalizedBenefitCard[] {
  const deadlineLabels = { alwaysOpen: L.t("card.benefitAlwaysOpen"), checkDetail: L.t("card.benefitCheckDetail") };
  return benefits.flatMap((benefit) => localizeBenefitListItem(L.localeCode, benefit, deadlineLabels) ?? []);
}

// 필터 칩에 보일 분야·구 이름(한국어 값 → 이 언어 이름)
export function benefitFilterLabels(cards: readonly LocalizedBenefitCard[]): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const card of cards) {
    labels[card.field] ??= card.fieldLabel;
    labels[card.district] ??= card.districtLabel;
  }
  return labels;
}
