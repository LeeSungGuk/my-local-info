// 외국어판 통합 검색이 받는 검색 목록(/{언어}/data/search.json). 한국어 목록은 scripts/build-search-index.js가 만든다.
// 외국어판은 그 언어의 목록·카드가 보여 주는 항목만 담는다: 카드에 보이는 칸이 모두 번역된 행사·혜택·음식점 후보·블로그 글이다.
// 검색어는 번역된 글로만 찾는다. 행사·혜택·글은 그 언어판이 있으면 그 주소, 없으면 한국어 주소로 간다(LocaleView.href).
import { isVisibleEvent } from "./event-visibility.ts";
import { getFoodPlaceMapSearchUrl, type FoodPlace } from "./food.ts";
import { formatLocaleDate, formatLocaleEventPeriod } from "./i18n-dates.ts";
import { shownEventCardFields } from "./i18n-items.ts";
import {
  localizeBenefitListItem,
  localizeFields,
  localizeFoodPlace,
  localizePostCards,
  POST_LIST_CARD_FIELDS,
  type LocaleView,
} from "./i18n-view.ts";
import type { Post } from "./posts.ts";
import type { PublicBenefitSummary } from "./public-benefits.ts";
import type { SearchIndexData, SearchIndexItem, SearchItemType } from "./search-types.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

export interface SearchIndexSources {
  events: readonly SeoulEventSummary[];
  benefits: readonly PublicBenefitSummary[];
  foodPlaces: readonly FoodPlace[];
  posts: readonly Post[];
  today: string;
  generatedAt: string;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

// scripts/build-search-index.js와 같은 기준: 상시 신청이거나 마감일이 없거나 지나지 않은 혜택
function isBenefitActive(benefit: Pick<PublicBenefitSummary, "isAlwaysOpen" | "deadlineSortKey">, today: string) {
  if (benefit.isAlwaysOpen || !benefit.deadlineSortKey || benefit.deadlineSortKey === "9999-12-31") return true;
  return benefit.deadlineSortKey >= today;
}

function eventItems(L: LocaleView, events: readonly SeoulEventSummary[], today: string): SearchIndexItem[] {
  const typeLabel = L.t("search.typeEvent");
  const noSchedule = L.t("card.eventNoSchedule");
  return events.flatMap((event) => {
    const localized = localizeFields(L.localeCode, event, shownEventCardFields(event));
    if (!localized) return [];
    return [
      {
        id: event.id,
        type: "event",
        typeLabel,
        title: localized.title,
        summary: localized.summary,
        category: localized.category,
        district: localized.district,
        tags: unique([localized.category, localized.district, localized.venue]),
        keywords: [typeLabel],
        href: L.href(`/events/${event.id}`),
        provider: "",
        venue: localized.venue,
        dateLabel: formatLocaleEventPeriod(L.localeCode, event, noSchedule),
        startDate: event.startDate,
        endDate: event.endDate,
        updatedAt: "",
        isActive: isVisibleEvent(event, today),
        isFree: event.isFree,
        isExternal: false,
      },
    ];
  });
}

function benefitItems(L: LocaleView, benefits: readonly PublicBenefitSummary[], today: string): SearchIndexItem[] {
  const typeLabel = L.t("search.typeBenefit");
  const deadlineLabels = { alwaysOpen: L.t("card.benefitAlwaysOpen"), checkDetail: L.t("card.benefitCheckDetail") };
  return benefits.flatMap((benefit) => {
    const card = localizeBenefitListItem(L.localeCode, benefit, deadlineLabels);
    if (!card) return [];
    return [
      {
        id: benefit.id,
        type: "benefit",
        typeLabel,
        title: card.title,
        summary: card.highlight,
        category: card.fieldLabel,
        district: card.districtLabel,
        tags: unique([card.fieldLabel, card.districtLabel]),
        keywords: [typeLabel],
        href: L.href(`/benefits/${benefit.id}`),
        provider: card.provider,
        venue: card.receptionAgency,
        dateLabel: card.deadlineLabel,
        startDate: "",
        endDate: benefit.isAlwaysOpen ? "" : benefit.deadlineSortKey || "",
        updatedAt: benefit.updatedAt || "",
        isActive: isBenefitActive(benefit, today),
        isFree: false,
        isExternal: false,
      },
    ];
  });
}

// 음식점 후보는 카카오맵 검색으로 간다. 지도 검색어는 한국어 원문 주소다(먹거리 카드와 같다).
function foodItems(L: LocaleView, places: readonly FoodPlace[]): SearchIndexItem[] {
  const typeLabel = L.t("search.typeFood");
  return places.flatMap((place) => {
    const localized = localizeFoodPlace(L.localeCode, place);
    if (!localized) return [];
    // 카드가 보여 주는 주소 하나만 번역을 보므로 그 주소를 쓴다(i18n-items.ts shownFoodPlaceFields).
    const address = place.roadAddress ? localized.roadAddress : localized.address;
    const area = [localized.district, localized.area].filter(Boolean).join(" · ");
    return [
      {
        id: place.id,
        type: "food",
        typeLabel,
        title: localized.name,
        summary: [area, localized.category].filter(Boolean).join(" · "),
        category: localized.category,
        district: localized.district,
        tags: unique([localized.category, localized.district, localized.area, localized.status]),
        keywords: [typeLabel],
        href: getFoodPlaceMapSearchUrl(place),
        provider: "",
        venue: address,
        dateLabel: formatLocaleDate(L.localeCode, place.updatedAt || place.licenseDate || ""),
        startDate: place.licenseDate || "",
        endDate: "",
        updatedAt: place.updatedAt || "",
        isActive: place.status === "영업",
        isFree: false,
        isExternal: true,
      },
    ];
  });
}

function postItems(L: LocaleView, posts: readonly Post[]): SearchIndexItem[] {
  const typeLabel = L.t("search.typeBlog");
  const provider = L.t("site.name");
  return localizePostCards(L.localeCode, posts, POST_LIST_CARD_FIELDS).map((post) => ({
    id: post.slug,
    type: "blog",
    typeLabel,
    title: post.cardTitle,
    summary: post.summary,
    category: post.category,
    district: "",
    tags: unique(post.tags),
    keywords: [typeLabel],
    href: L.href(`/blog/${post.slug}`),
    provider,
    venue: "",
    dateLabel: formatLocaleDate(L.localeCode, post.date),
    startDate: "",
    endDate: "",
    updatedAt: post.updatedAt || post.date,
    isActive: true,
    isFree: false,
    isExternal: false,
  }));
}

// 한국어 목록과 같은 순서(행사 → 혜택 → 먹거리 → 블로그)로 번역된 항목만 담는다.
export function buildLocalizedSearchIndex(L: LocaleView, sources: SearchIndexSources): SearchIndexData {
  const items = [
    ...eventItems(L, sources.events, sources.today),
    ...benefitItems(L, sources.benefits, sources.today),
    ...foodItems(L, sources.foodPlaces),
    ...postItems(L, sources.posts),
  ];
  const count = (type: SearchItemType) => items.filter((item) => item.type === type).length;
  return {
    generatedAt: sources.generatedAt,
    counts: { event: count("event"), benefit: count("benefit"), food: count("food"), blog: count("blog") },
    items,
  };
}
