// 외국어판 페이지 목록. 번역이 모두 준비된 (언어, 페이지)만 만든다.
// 번역이 하나도 없으면 외국어 페이지는 0개이고, 언어 메뉴·첫 진입 카드·hreflang·사이트맵 언어 항목도 생기지 않는다.
// 외국어판의 색인 여부와 사이트맵 포함 여부는 한국어판을 따르고, 색인 설정(index-policy-config.ts)에서 끈 언어·종류는 noindex다.
import type { Metadata } from "next";
import { DEFAULT_LOCALE, FOREIGN_LOCALES, getSiteLocale, localizePath, SITE_LOCALES } from "./i18n-locales.ts";
import { getDistrictBySlug, getGuidedDistrictBySlug, getGuidedDistricts, SEOUL_DISTRICTS } from "./districts.ts";
import {
  benefitCardSourcesById,
  eventCardSourcesById,
  eventSourcesById,
  postCardSources,
  postPageSources,
} from "./i18n-items.ts";
import { MESSAGES, messageKeysWithPrefixes } from "./i18n-messages.ts";
import { getI18nDataDir, getTranslator, hasTranslations } from "./i18n-store.ts";
import { isForeignKindIndexed } from "./index-policy-config.ts";
import { languageVersionsMeta } from "./i18n-targets.ts";
import { buildPageMetadata, DEFAULT_OG_IMAGE, type SocialImage } from "./page-metadata.ts";
import {
  districtFoodPageSources,
  districtListPageSources,
  districtPageSources,
  eventOverrideTranslationSources,
  foodPageSources,
  homePageSources,
  privacyTranslationSources,
  seasonHubLinkSources,
  seasonHubPageSources,
  searchPageSources,
  situationTranslationSources,
} from "./i18n-sources.ts";
import { BENEFIT_LIST_PAGES, BLOG_LIST_PAGES, getListPagePath, getPageCount, type ListPages } from "./list-pagination.ts";
import { getAllPosts, type Post } from "./posts.ts";
import { getSeasonHubBySlug, getSeasonHubPath, getSeasonHubsForEvent, SEASON_HUBS } from "./season-hubs.ts";
import { getAllSituations } from "./situations.ts";
import { absolutePageUrl } from "./site-config.ts";

// 모든 외국어 페이지가 쓰는 머리말·꼬리말·언어 메뉴 글자
const CHROME_MESSAGE_PREFIXES = ["site.", "chrome.", "nav.", "footer.", "language."];

export interface ForeignPageKind {
  kind: string;
  messagePrefixes: readonly string[];
  // 화면 글자 밖에서 그 종류의 모든 페이지가 번역해야 하는 데이터 원문(개인정보 표 등). 원문 그대로 번역 키가 된다.
  sources?: () => readonly string[];
  // 페이지마다 다른 데이터 원문(구 페이지의 그 구 글 등). 한 페이지의 원문이 빠지면 그 페이지만 외국어판이 없다.
  pathSources?: (koreanPath: string) => readonly string[];
  koreanPaths: () => readonly string[];
  // 언어마다 만들 수 있는 주소가 다를 때(혜택 목록 쪽 수는 번역된 혜택 수로 정한다). 없으면 koreanPaths 전부다.
  localeKoreanPaths?: (localeCode: string) => readonly string[];
}

// 주소의 마지막 칸("/districts/jongno/" → "jongno")
function lastSegment(koreanPath: string) {
  return koreanPath.split("/").filter(Boolean).at(-1) ?? "";
}

function withSlash(path: string) {
  return path.endsWith("/") ? path : `${path}/`;
}

// 행사·혜택·블로그 원문은 데이터 파일을 읽어 모으므로 빌드에서 한 번만 읽는다.
let eventSourcesCache: Map<string, string[]> | null = null;
let eventCardSourcesCache: Map<string, string[]> | null = null;
let benefitSourcesCache: Map<string, string[]> | null = null;
let postsCache: Map<string, Post> | null = null;

function postsBySlug() {
  return (postsCache ??= new Map(getAllPosts().map((post) => [post.slug, post])));
}

function eventSources() {
  return (eventSourcesCache ??= eventSourcesById());
}

function eventCardSources() {
  return (eventCardSourcesCache ??= eventCardSourcesById());
}

function benefitSources() {
  return (benefitSourcesCache ??= benefitCardSourcesById());
}

// 행사 상세: 그 행사의 원문, 그 행사의 시즌 허브 이름·상태, 공식 값 출처 이름
function eventPageSources(eventId: string): readonly string[] {
  const sources = eventSources().get(eventId);
  if (!sources) return [];
  return [...sources, ...seasonHubLinkSources(getSeasonHubsForEvent(eventId)), ...eventOverrideTranslationSources(eventId)];
}

// 목록 1쪽부터 마지막 쪽까지의 주소("/benefits/", "/benefits/page/2/", ...)
function listPaths(list: ListPages, itemCount: number): string[] {
  return Array.from({ length: getPageCount(list, itemCount) }, (_, index) => withSlash(getListPagePath(list, index + 1)));
}

// 번역된 항목 수만큼의 목록 쪽. 번역된 항목이 하나도 없으면 빈 목록이 되므로 만들지 않는다.
function translatedListPaths(list: ListPages, localeCode: string, itemSources: Iterable<readonly string[]>): string[] {
  let count = 0;
  for (const sources of itemSources) if (hasTranslations(localeCode, sources)) count += 1;
  return count > 0 ? listPaths(list, count) : [];
}

// 구별 먹거리 주소("/districts/jongno/food/")의 구
function foodDistrictFromPath(koreanPath: string) {
  return getGuidedDistrictBySlug(koreanPath.split("/").filter(Boolean)[1] ?? "");
}

// 외국어판을 만드는 페이지 종류.
// 행사·혜택·글 목록과 음식점 후보는 번역된 항목만 보여 주므로 페이지를 만들지 정할 때 보지 않는다.
// 혜택·블로그 목록은 번역된 항목만 24개씩 나누므로 언어마다 쪽 수가 다를 수 있다. 행사·혜택·블로그 목록은 번역된 항목이 없으면 만들지 않는다.
export const FOREIGN_PAGE_KINDS: readonly ForeignPageKind[] = [
  { kind: "about", messagePrefixes: ["about."], koreanPaths: () => ["/about/"] },
  { kind: "contact", messagePrefixes: ["contact."], koreanPaths: () => ["/contact/"] },
  { kind: "disclosure", messagePrefixes: ["disclosure."], koreanPaths: () => ["/disclosure/"] },
  { kind: "notice", messagePrefixes: ["notice."], koreanPaths: () => ["/notice/"] },
  { kind: "privacy", messagePrefixes: ["privacy."], sources: privacyTranslationSources, koreanPaths: () => ["/privacy/"] },
  {
    kind: "districts",
    messagePrefixes: ["districts.", "district."],
    sources: districtListPageSources,
    koreanPaths: () => ["/districts/"],
  },
  {
    kind: "district",
    messagePrefixes: ["district.", "card."],
    pathSources: (koreanPath) => {
      const district = getDistrictBySlug(lastSegment(koreanPath));
      return district ? districtPageSources(district) : [];
    },
    koreanPaths: () => SEOUL_DISTRICTS.map((district) => `/districts/${district.slug}/`),
  },
  {
    kind: "season",
    messagePrefixes: ["season."],
    pathSources: (koreanPath) => {
      const hub = getSeasonHubBySlug(lastSegment(koreanPath));
      return hub ? seasonHubPageSources(hub) : [];
    },
    koreanPaths: () => SEASON_HUBS.map((hub) => withSlash(getSeasonHubPath(hub))),
  },
  {
    kind: "situation",
    messagePrefixes: ["situation."],
    sources: situationTranslationSources,
    koreanPaths: () => getAllSituations().map((situation) => withSlash(situation.href)),
  },
  {
    kind: "events",
    messagePrefixes: ["events.", "card."],
    sources: () => seasonHubLinkSources(),
    koreanPaths: () => ["/events/"],
    // 카드가 번역된 행사가 하나도 없으면 빈 목록이 되므로 만들지 않는다.
    localeKoreanPaths: (localeCode) =>
      [...eventCardSources().values()].some((sources) => hasTranslations(localeCode, sources)) ? ["/events/"] : [],
  },
  {
    kind: "event",
    messagePrefixes: ["event.", "card."],
    pathSources: (koreanPath) => eventPageSources(lastSegment(koreanPath)),
    koreanPaths: () => [...eventSources().keys()].map((id) => `/events/${id}/`),
  },
  {
    kind: "benefits",
    messagePrefixes: ["benefits.", "list.", "card."],
    koreanPaths: () => listPaths(BENEFIT_LIST_PAGES, benefitSources().size),
    localeKoreanPaths: (localeCode) => translatedListPaths(BENEFIT_LIST_PAGES, localeCode, benefitSources().values()),
  },
  {
    kind: "blog",
    messagePrefixes: ["blog.", "list."],
    koreanPaths: () => listPaths(BLOG_LIST_PAGES, postsBySlug().size),
    localeKoreanPaths: (localeCode) =>
      translatedListPaths(BLOG_LIST_PAGES, localeCode, [...postsBySlug().values()].map(postCardSources)),
  },
  {
    kind: "post",
    messagePrefixes: ["blog."],
    pathSources: (koreanPath) => {
      const post = postsBySlug().get(lastSegment(koreanPath));
      return post ? postPageSources(post) : [];
    },
    koreanPaths: () => [...postsBySlug().keys()].map((slug) => `/blog/${slug}/`),
  },
  { kind: "food", messagePrefixes: ["food."], sources: foodPageSources, koreanPaths: () => ["/food/"] },
  {
    kind: "district-food",
    messagePrefixes: ["food."],
    pathSources: (koreanPath) => {
      const district = foodDistrictFromPath(koreanPath);
      return district ? districtFoodPageSources(district) : [];
    },
    koreanPaths: () => getGuidedDistricts().map((district) => `/districts/${district.slug}/food/`),
  },
  // 홈 검색창은 그 언어의 통합 검색으로 가므로 검색 화면 글자도 본다. 홈이 있는 언어는 통합 검색도 있다.
  { kind: "home", messagePrefixes: ["home.", "search.", "card."], sources: homePageSources, koreanPaths: () => ["/"] },
  { kind: "search", messagePrefixes: ["search.", "card."], sources: searchPageSources, koreanPaths: () => ["/search/"] },
];

export interface ForeignPage {
  localeCode: string;
  kind: string;
  koreanPath: string;
  path: string;
}

function isMessagesReady(localeCode: string, prefixes: readonly string[], sources: readonly string[] = []) {
  return hasTranslations(localeCode, [...messageKeysWithPrefixes(prefixes).map((key) => MESSAGES[key]), ...sources]);
}

function findForeignPages(kinds: readonly ForeignPageKind[]): ForeignPage[] {
  const pages: ForeignPage[] = [];
  for (const locale of FOREIGN_LOCALES) {
    if (!isMessagesReady(locale.code, CHROME_MESSAGE_PREFIXES)) continue;
    for (const kind of kinds) {
      if (!isMessagesReady(locale.code, kind.messagePrefixes, kind.sources?.() ?? [])) continue;
      for (const koreanPath of kind.localeKoreanPaths?.(locale.code) ?? kind.koreanPaths()) {
        if (kind.pathSources && !hasTranslations(locale.code, kind.pathSources(koreanPath))) continue;
        pages.push({ localeCode: locale.code, kind: kind.kind, koreanPath, path: localizePath(locale.code, koreanPath) });
      }
    }
  }
  return pages;
}

// 머리말·메타데이터·사이트맵이 페이지마다 여러 번 부르므로 번역 폴더마다 한 번만 찾는다.
const foreignPagesCache = new Map<string, ForeignPage[]>();

export function getForeignPages(kinds: readonly ForeignPageKind[] = FOREIGN_PAGE_KINDS): ForeignPage[] {
  if (kinds !== FOREIGN_PAGE_KINDS) return findForeignPages(kinds);
  const dataDir = getI18nDataDir();
  const cached = foreignPagesCache.get(dataDir);
  if (cached) return cached;
  const pages = findForeignPages(kinds);
  foreignPagesCache.set(dataDir, pages);
  return pages;
}

export function findForeignPage(localeCode: string, koreanPath: string, pages = getForeignPages()) {
  return pages.find((page) => page.localeCode === localeCode && page.koreanPath === koreanPath);
}

// 색인하는 외국어판. 색인 설정에서 끈 언어·종류를 뺀다. hreflang과 사이트맵 언어 항목은 이 페이지만 쓴다.
const indexedPagesCache = new WeakMap<readonly ForeignPage[], ForeignPage[]>();

export function getIndexedForeignPages(
  pages: readonly ForeignPage[] = getForeignPages(),
  isIndexed: (localeCode: string, kind: string) => boolean = isForeignKindIndexed,
): ForeignPage[] {
  if (isIndexed !== isForeignKindIndexed) return pages.filter((page) => isIndexed(page.localeCode, page.kind));
  const cached = indexedPagesCache.get(pages);
  if (cached) return cached;
  const indexed = pages.filter((page) => isForeignKindIndexed(page.localeCode, page.kind));
  indexedPagesCache.set(pages, indexed);
  return indexed;
}

// 한 페이지의 언어별 주소(hreflang). 색인하는 외국어판이 없으면 undefined다. x-default는 언어 선택 카드가 있는 한국어판이다.
// pages는 색인하는 외국어판 목록이다(getIndexedForeignPages).
export function getLanguageAlternates(
  koreanPath: string,
  pages: readonly ForeignPage[] = getIndexedForeignPages(),
): Record<string, string> | undefined {
  const versions = pages.filter((page) => page.koreanPath === koreanPath);
  if (versions.length === 0) return undefined;

  const languages: Record<string, string> = {};
  for (const locale of SITE_LOCALES) {
    if (locale.code === DEFAULT_LOCALE) {
      languages[locale.langTag] = absolutePageUrl(koreanPath);
      continue;
    }
    const version = versions.find((page) => page.localeCode === locale.code);
    if (version) languages[locale.langTag] = absolutePageUrl(version.path);
  }
  languages["x-default"] = absolutePageUrl(koreanPath);
  return languages;
}

// 페이지 metadata에 hreflang을 더한다. 외국어판이 없으면 metadata를 그대로 돌려준다.
// 색인 설정에서 끈 언어판은 hreflang에 넣지 않고, 언어 메뉴만 읽는 meta에 모든 언어판을 적는다.
export function withLanguageAlternates(
  metadata: Metadata,
  koreanPath: string,
  pages = getIndexedForeignPages(),
  allPages: readonly ForeignPage[] = getForeignPages(),
): Metadata {
  const languages = getLanguageAlternates(koreanPath, pages);
  const versions = getLanguageAlternates(koreanPath, allPages);
  let result = metadata;
  if (languages) {
    result = { ...result, alternates: { ...result.alternates, canonical: result.alternates?.canonical ?? "./", languages } };
  }
  if (versions && Object.keys(versions).length !== Object.keys(languages ?? {}).length) {
    result = { ...result, other: { ...result.other, ...languageVersionsMeta(versions) } };
  }
  return result;
}

// 언어판 페이지의 메타데이터. 외국어판은 그 언어의 사이트 이름, og:locale, 기본 공유 이미지 설명을 쓰고,
// 색인하는 외국어판이 있으면 hreflang을 붙인다. 한국어판은 buildPageMetadata와 같다.
export function buildLocalizedPageMetadata(
  localeCode: string,
  koreanPath: string,
  input: { title: string; description: string; type?: "website" | "article"; image?: SocialImage },
  pages = getIndexedForeignPages(),
): Metadata {
  const locale = getSiteLocale(localeCode);
  const t = getTranslator(localeCode);
  const foreign =
    locale && locale.code !== DEFAULT_LOCALE
      ? {
          siteName: locale.siteName,
          ogLocale: locale.ogLocale,
          image: input.image ?? { ...DEFAULT_OG_IMAGE, alt: t("site.homeTitle") },
        }
      : {};
  return withLanguageAlternates(buildPageMetadata({ ...input, ...foreign }), koreanPath, pages);
}

// 이 언어로 갈 수 있는 주소. 외국어판이 있으면 그 주소, 없으면 한국어 주소다. "#"·"?" 뒤는 그대로 붙인다.
export function localizedHref(localeCode: string, koreanHref: string, pages = getForeignPages()): string {
  if (localeCode === DEFAULT_LOCALE) return koreanHref;
  const cut = koreanHref.search(/[?#]/);
  const pathPart = cut < 0 ? koreanHref : koreanHref.slice(0, cut);
  const rest = cut < 0 ? "" : koreanHref.slice(cut);
  const koreanPath = pathPart.endsWith("/") ? pathPart : `${pathPart}/`;
  return findForeignPage(localeCode, koreanPath, pages) ? `${localizePath(localeCode, koreanPath)}${rest}` : koreanHref;
}

// 언어마다 첫 화면 주소. 그 언어의 홈이 아직 없으면 null이다. 언어 메뉴가 같은 페이지의 외국어판이 없을 때 쓴다.
export function getLocaleHomes(pages = getForeignPages()): Record<string, string | null> {
  return Object.fromEntries(
    SITE_LOCALES.map((locale) => [
      locale.code,
      locale.code === DEFAULT_LOCALE ? "/" : findForeignPage(locale.code, "/", pages) ? localizePath(locale.code, "/") : null,
    ]),
  );
}

// 사이트맵: 한국어 페이지에 언어별 주소를 달고, 그 외국어판을 바로 뒤에 넣는다.
// 한국어판이 사이트맵에 있을 때만 외국어판이 들어가므로 둘의 색인 기준이 같다. pages는 색인하는 외국어판 목록이다.
export function addLanguageVersions<T extends { path: string; lastModified?: string; alternates?: Record<string, string> }>(
  sitemapPages: T[],
  pages = getIndexedForeignPages(),
): T[] {
  if (pages.length === 0) return sitemapPages;
  return sitemapPages.flatMap((page) => {
    const koreanPath = page.path.endsWith("/") ? page.path : `${page.path}/`;
    const alternates = getLanguageAlternates(koreanPath, pages);
    if (!alternates) return [page];
    const versions = pages.filter((foreignPage) => foreignPage.koreanPath === koreanPath);
    return [{ ...page, alternates }, ...versions.map((version) => ({ ...page, path: version.path, alternates }))];
  });
}

export function hasForeignPages(pages = getForeignPages()): boolean {
  return pages.length > 0;
}

export function getLocaleLangTag(localeCode: string): string {
  return getSiteLocale(localeCode)?.langTag ?? localeCode;
}
