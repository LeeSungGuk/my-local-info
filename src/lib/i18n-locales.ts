// 사이트 언어 목록. 한국어가 기본이고 지금 주소를 그대로 쓴다. 외국어는 /{pathPrefix}/ 아래에 둔다.
// 언어를 더할 때(예: 태국어, 베트남어)는 여기에 한 줄을 더하고 국기 그림(FlagIcon)을 더한다.
import { SITE_NAME } from "./site-config.ts";

export const DEFAULT_LOCALE = "ko";

export interface SiteLocale {
  code: string;
  // 주소 앞부분. 한국어는 빈 값이다.
  pathPrefix: string;
  // <html lang>, hreflang, JSON-LD inLanguage에 쓰는 BCP 47 값
  langTag: string;
  ogLocale: string;
  // 그 언어로 쓴 언어 이름
  nativeName: string;
  // 그 언어로 쓴 사이트 이름. 번역하지 않고 여기에 고정한다. 용어집(data/i18n/glossary.json)의 "서울시티" 표기와 같아야 한다.
  siteName: string;
  flag: "kr" | "us" | "jp" | "cn" | "tw";
}

export const SITE_LOCALES: readonly SiteLocale[] = [
  { code: "ko", pathPrefix: "", langTag: "ko", ogLocale: "ko_KR", nativeName: "한국어", siteName: SITE_NAME, flag: "kr" },
  { code: "en", pathPrefix: "en", langTag: "en", ogLocale: "en_US", nativeName: "English", siteName: "Seoulcity", flag: "us" },
  { code: "ja", pathPrefix: "ja", langTag: "ja", ogLocale: "ja_JP", nativeName: "日本語", siteName: "ソウルシティ", flag: "jp" },
  {
    code: "zh-hans",
    pathPrefix: "zh-hans",
    langTag: "zh-Hans",
    ogLocale: "zh_CN",
    nativeName: "简体中文",
    siteName: "Seoulcity",
    flag: "cn",
  },
  {
    code: "zh-hant",
    pathPrefix: "zh-hant",
    langTag: "zh-Hant",
    ogLocale: "zh_TW",
    nativeName: "繁體中文",
    siteName: "Seoulcity",
    flag: "tw",
  },
];

export const FOREIGN_LOCALES = SITE_LOCALES.filter((locale) => locale.code !== DEFAULT_LOCALE);

export function getSiteLocale(code: string): SiteLocale | undefined {
  return SITE_LOCALES.find((locale) => locale.code === code);
}

// 그 언어의 사이트 이름. 모르는 언어는 한국어 이름이다.
export function getSiteName(code: string): string {
  return getSiteLocale(code)?.siteName ?? SITE_NAME;
}

// 한국어 주소("/about/")를 그 언어의 주소로 바꾼다. 경로는 "/"로 시작하고 "/"로 끝난다.
export function localizePath(localeCode: string, koreanPath: string): string {
  const locale = getSiteLocale(localeCode);
  if (!locale || locale.pathPrefix === "") return koreanPath;
  return `/${locale.pathPrefix}${koreanPath}`;
}

// 주소에서 언어와 한국어 기준 경로를 찾는다. 언어 접두사가 없으면 한국어다.
export function splitLocalePath(pathname: string): { localeCode: string; koreanPath: string } {
  const [, first = ""] = pathname.split("/");
  const locale = FOREIGN_LOCALES.find((item) => item.pathPrefix === first);
  if (!locale) return { localeCode: DEFAULT_LOCALE, koreanPath: pathname };
  const rest = pathname.slice(locale.pathPrefix.length + 1);
  return { localeCode: locale.code, koreanPath: rest === "" ? "/" : rest };
}

// 브라우저 언어 목록(navigator.languages)에서 사이트 언어를 고른다. 맞는 것이 없으면 한국어다.
export function matchBrowserLocale(languages: readonly string[], available: readonly string[]): string {
  for (const raw of languages) {
    const tag = raw.toLowerCase();
    const code = tag.startsWith("zh")
      ? /hant|-tw|-hk|-mo/.test(tag)
        ? "zh-hant"
        : "zh-hans"
      : tag.split("-")[0];
    if (available.includes(code)) return code;
  }
  return DEFAULT_LOCALE;
}
