// 배포 파일 수를 Cloudflare Pages Free 한도(20,000개) 안에 두는 설정이다.
// Next 정적 빌드는 페이지마다 index.html, index.txt(클릭 이동용), __next.*.txt(미리 받기용 조각)를 만든다.
// 빌드 뒤 scripts/prune-build-output.mjs가 아래 단계에 맞춰 .txt를 지우고 파일 수를 센다.
// 링크(SiteLink)는 같은 단계를 보고 미리 받기를 끄거나 일반 <a>로 바뀐다. 지운 파일을 요청하지 않게 하기 위해서다.
//  - "full": 모두 둔다. 링크가 화면에 보이면 미리 받는다.
//  - "navigation": index.html과 index.txt만 둔다. 클릭 이동은 그대로이고 미리 받기만 끈다.
//  - "html": index.html만 둔다. 링크는 일반 <a>이고 클릭하면 페이지를 새로 읽는다.
import { DEFAULT_LOCALE, splitLocalePath } from "./i18n-locales.ts";

export type RscFilesLevel = "full" | "navigation" | "html";

export interface RscFilesSettings {
  korean: RscFilesLevel;
  koreanBenefitDetail: RscFilesLevel;
  foreign: RscFilesLevel;
}

export const DEPLOY_FILES = {
  // Free 한도 20,000개의 90%. 넘으면 빌드가 실패한다.
  maxFiles: 18_000,
  // 2026-12-17 결정(D): 1년 뒤 행사 764개에서도 약 12,800개다. docs/works/multilingual/plan.md 참고.
  rscFiles: { korean: "navigation", koreanBenefitDetail: "navigation", foreign: "html" } satisfies RscFilesSettings,
};

// Next 정적 빌드는 동적 경로의 값이 0개면 실패한다(오류 E87). 외국어판이 하나도 없을 때
// src/app/[lang]이 이 이름으로 빈 페이지 1개를 만들고, 빌드 뒤 prune 단계가 지운다.
export const BUILD_PLACEHOLDER_SEGMENT = "__i18n_placeholder";

const BENEFIT_DETAIL_PATH = /^\/benefits\/(?!page\/)[^/]+\/$/;

function isSitePath(href: string) {
  return href.startsWith("/") && !href.startsWith("//");
}

// "/en/about?x=1#y" -> { localeCode: "en", koreanPath: "/about/" }
function splitHref(href: string) {
  const cut = href.search(/[?#]/);
  const pathname = cut < 0 ? href : href.slice(0, cut);
  return splitLocalePath(pathname.endsWith("/") ? pathname : `${pathname}/`);
}

// 사이트 안 경로("/events/", "/en/about/?x=1#y")의 단계. 사이트 밖 주소는 undefined다.
export function rscFilesLevel(href: string, settings: RscFilesSettings = DEPLOY_FILES.rscFiles): RscFilesLevel | undefined {
  if (!isSitePath(href)) return undefined;
  const { localeCode, koreanPath } = splitHref(href);
  if (localeCode !== DEFAULT_LOCALE) return settings.foreign;
  if (BENEFIT_DETAIL_PATH.test(koreanPath)) return settings.koreanBenefitDetail;
  return settings.korean;
}

// next.config의 trailingSlash: true와 같게 경로 끝에 "/"를 붙인다. Link는 스스로 붙이지만 일반 <a>는 붙이지 않는다.
// 파일 경로("/rss.xml")와 사이트 밖 주소는 그대로 둔다.
export function withTrailingSlash(href: string): string {
  if (!isSitePath(href)) return href;
  const cut = href.search(/[?#]/);
  const pathname = cut < 0 ? href : href.slice(0, cut);
  if (pathname.endsWith("/") || /\.[^/]+$/.test(pathname)) return href;
  return `${pathname}/${cut < 0 ? "" : href.slice(cut)}`;
}

// SiteLink가 링크를 그리는 방법.
//  - "anchor": 일반 <a>. 대상에 index.txt가 없거나, 한국어와 외국어 사이를 오가는 링크다.
//    한국어와 외국어는 루트 레이아웃이 달라서 Next가 index.txt를 받은 뒤에도 페이지를 새로 읽는다.
//  - "link-no-prefetch": Next 클릭 이동만 쓰고 미리 받기는 끈다.
//  - "link": Next 기본 동작이다. 사이트 밖 주소와 "#..." 같은 주소도 여기다.
export type SiteLinkKind = "anchor" | "link-no-prefetch" | "link";

export function siteLinkKind(
  href: string,
  currentPathname: string,
  settings: RscFilesSettings = DEPLOY_FILES.rscFiles,
): SiteLinkKind {
  const level = rscFilesLevel(href, settings);
  if (level === undefined) return "link";
  const crossesRootLayout =
    (splitHref(href).localeCode === DEFAULT_LOCALE) !== (splitHref(currentPathname).localeCode === DEFAULT_LOCALE);
  if (level === "html" || crossesRootLayout) return "anchor";
  return level === "navigation" ? "link-no-prefetch" : "link";
}
