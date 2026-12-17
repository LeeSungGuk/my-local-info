// 언어 메뉴와 첫 진입 카드가 언어마다 이동할 주소를 고른다(브라우저에서 실행).
// 같은 페이지의 다른 언어판은 <head>의 hreflang 링크에서 읽는다. 그래서 메뉴의 주소와 hreflang이 늘 같다.
// 그 언어판이 없으면 그 언어의 홈으로 가고, 홈도 없으면 null(선택 불가)이다.
import { SITE_LOCALES } from "./i18n-locales.ts";

export const LOCALE_STORAGE_KEY = "seoulcity.locale";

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

export function readAlternateLinks(root: Pick<Document, "querySelectorAll">): Record<string, string> {
  const alternates: Record<string, string> = {};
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
