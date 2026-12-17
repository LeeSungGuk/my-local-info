// 외국어판 페이지 목록. 번역이 모두 준비된 (언어, 페이지)만 만든다.
// 번역이 하나도 없으면 외국어 페이지는 0개이고, 언어 메뉴·첫 진입 카드·hreflang·사이트맵 언어 항목도 생기지 않는다.
// 외국어판의 색인 여부와 사이트맵 포함 여부는 한국어판을 따른다(index-policy.ts).
import type { Metadata } from "next";
import { DEFAULT_LOCALE, FOREIGN_LOCALES, getSiteLocale, localizePath, SITE_LOCALES } from "./i18n-locales.ts";
import { MESSAGES, messageKeysWithPrefixes } from "./i18n-messages.ts";
import { getTranslator, hasTranslations } from "./i18n-store.ts";
import { buildPageMetadata, DEFAULT_OG_IMAGE, type SocialImage } from "./page-metadata.ts";
import { privacyTranslationSources } from "./i18n-sources.ts";
import { absolutePageUrl } from "./site-config.ts";

// 모든 외국어 페이지가 쓰는 머리말·꼬리말·언어 메뉴 글자
const CHROME_MESSAGE_PREFIXES = ["site.", "chrome.", "nav.", "footer.", "language."];

export interface ForeignPageKind {
  kind: string;
  messagePrefixes: readonly string[];
  // 화면 글자 밖에서 그 페이지가 번역해야 하는 데이터 원문(개인정보 표 등). 원문 그대로 번역 키가 된다.
  sources?: () => readonly string[];
  koreanPaths: () => readonly string[];
}

// 외국어판을 만드는 페이지 종류. 행사·혜택·블로그·먹거리·홈·검색과 구·시즌·상황 페이지는 항목 번역이 생기는 다음 PR에서 더한다.
export const FOREIGN_PAGE_KINDS: readonly ForeignPageKind[] = [
  { kind: "about", messagePrefixes: ["about."], koreanPaths: () => ["/about/"] },
  { kind: "contact", messagePrefixes: ["contact."], koreanPaths: () => ["/contact/"] },
  { kind: "disclosure", messagePrefixes: ["disclosure."], koreanPaths: () => ["/disclosure/"] },
  { kind: "notice", messagePrefixes: ["notice."], koreanPaths: () => ["/notice/"] },
  { kind: "privacy", messagePrefixes: ["privacy."], sources: privacyTranslationSources, koreanPaths: () => ["/privacy/"] },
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

export function getForeignPages(kinds: readonly ForeignPageKind[] = FOREIGN_PAGE_KINDS): ForeignPage[] {
  const pages: ForeignPage[] = [];
  for (const locale of FOREIGN_LOCALES) {
    if (!isMessagesReady(locale.code, CHROME_MESSAGE_PREFIXES)) continue;
    for (const kind of kinds) {
      if (!isMessagesReady(locale.code, kind.messagePrefixes, kind.sources?.() ?? [])) continue;
      for (const koreanPath of kind.koreanPaths()) {
        pages.push({ localeCode: locale.code, kind: kind.kind, koreanPath, path: localizePath(locale.code, koreanPath) });
      }
    }
  }
  return pages;
}

export function findForeignPage(localeCode: string, koreanPath: string, pages = getForeignPages()) {
  return pages.find((page) => page.localeCode === localeCode && page.koreanPath === koreanPath);
}

// 한 페이지의 언어별 주소(hreflang). 외국어판이 없으면 undefined다. x-default는 언어 선택 카드가 있는 한국어판이다.
export function getLanguageAlternates(koreanPath: string, pages = getForeignPages()): Record<string, string> | undefined {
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
export function withLanguageAlternates(metadata: Metadata, koreanPath: string, pages = getForeignPages()): Metadata {
  const languages = getLanguageAlternates(koreanPath, pages);
  if (!languages) return metadata;
  return {
    ...metadata,
    alternates: { ...metadata.alternates, canonical: metadata.alternates?.canonical ?? "./", languages },
  };
}

// 언어판 페이지의 메타데이터. 외국어판은 그 언어의 사이트 이름, og:locale, 기본 공유 이미지 설명을 쓰고,
// 외국어판이 있으면 hreflang을 붙인다. 한국어판은 buildPageMetadata와 같다.
export function buildLocalizedPageMetadata(
  localeCode: string,
  koreanPath: string,
  input: { title: string; description: string; type?: "website" | "article"; image?: SocialImage },
  pages = getForeignPages(),
): Metadata {
  const locale = getSiteLocale(localeCode);
  const t = getTranslator(localeCode);
  const foreign =
    locale && locale.code !== DEFAULT_LOCALE
      ? {
          siteName: t("site.name"),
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
// 한국어판이 사이트맵에 있을 때만 외국어판이 들어가므로 둘의 색인 기준이 같다.
export function addLanguageVersions<T extends { path: string; lastModified?: string; alternates?: Record<string, string> }>(
  sitemapPages: T[],
  pages = getForeignPages(),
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
