// 언어 메뉴와 첫 진입 카드가 언어마다 이동할 주소를 고른다(브라우저에서 실행).
// 같은 페이지의 다른 언어판은 <head>의 hreflang 링크에서 읽는다. 그래서 메뉴의 주소와 hreflang이 늘 같다.
// noindex라 hreflang에 넣지 않은 언어판은 메뉴만 읽는 meta(LANGUAGE_VERSIONS_META)에서 읽는다.
// 그 언어판이 없으면 그 언어의 홈으로 가고, 홈도 없으면 null(선택 불가)이다.
import { SITE_LOCALES } from "./i18n-locales.ts";

export const LOCALE_STORAGE_KEY = "seoulcity.locale";

// hreflang에 넣지 않은 언어판까지 담은 언어별 주소. 검색엔진이 쓰는 hreflang이 아니라 언어 메뉴만 읽는다.
export const LANGUAGE_VERSIONS_META = "seoulcity-language-versions";

// hreflang 주소는 https://seoulcities.net/... 전체 주소다. 미리보기 주소에서도 같은 사이트 안으로 가도록 경로만 쓴다.
export function toSitePath(href: string): string {
  try {
    const url = new URL(href, "https://seoulcities.net");
    return `${url.pathname}${url.search}`;
  } catch {
    return href;
  }
}

export function resolveLocaleTargets(
  alternates: Readonly<Record<string, string>>,
  localeHomes: Readonly<Record<string, string | null>>,
): Record<string, string | null> {
  return Object.fromEntries(
    SITE_LOCALES.map((locale) => {
      const alternate = alternates[locale.langTag];
      return [locale.code, alternate ? toSitePath(alternate) : (localeHomes[locale.code] ?? null)];
    }),
  );
}

// metadata.other에 넣을 메뉴용 meta. 값은 {언어 태그: 사이트 경로} JSON이다(x-default는 뺀다).
export function languageVersionsMeta(languages: Readonly<Record<string, unknown>>): Record<string, string> {
  const versions = Object.fromEntries(
    Object.entries(languages).flatMap(([lang, href]) =>
      lang !== "x-default" && typeof href === "string" ? [[lang, toSitePath(href)]] : [],
    ),
  );
  return { [LANGUAGE_VERSIONS_META]: JSON.stringify(versions) };
}

export function parseLanguageVersions(content: string | null): Record<string, string> {
  try {
    const value: unknown = JSON.parse(content ?? "");
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return {};
  }
}

export function readAlternateLinks(root: Pick<Document, "querySelectorAll">): Record<string, string> {
  const alternates: Record<string, string> = {};
  root.querySelectorAll<HTMLMetaElement>(`meta[name="${LANGUAGE_VERSIONS_META}"]`).forEach((meta) => {
    Object.assign(alternates, parseLanguageVersions(meta.getAttribute("content")));
  });
  root.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]').forEach((link) => {
    const lang = link.getAttribute("hreflang");
    const href = link.getAttribute("href");
    if (lang && href && lang !== "x-default") alternates[lang] = href;
  });
  return alternates;
}

export function readSavedLocale(): string | null {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLocale(localeCode: string) {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, localeCode);
  } catch {
    // 저장소를 쓸 수 없으면(사생활 보호 모드 등) 저장만 건너뛴다.
  }
}
