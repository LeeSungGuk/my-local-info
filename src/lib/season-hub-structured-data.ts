import type { LocaleView } from "./i18n-view.ts";
import { buildBreadcrumbList } from "./json-ld.ts";
import { getSeasonHubPath, type SeasonHub } from "./season-hubs.ts";
import { absolutePageUrl } from "./site-config.ts";

// 시즌 허브 JSON-LD는 WebPage와 BreadcrumbList만 낸다. Event는 행사 상세가 낸다.
// 일정이 확정되지 않았거나(예정 기간) 발표 전인(기간 없음) 허브도 같다. 검색 결과에 틀린 날짜가 나가지 않게 한다.
// 외국어판은 그 언어의 주소와 inLanguage를 쓴다. 이동 경로의 홈·행사처럼 아직 외국어판이 없는 페이지는 한국어 주소다.
export function getSeasonHubStructuredData(
  L: Pick<LocaleView, "href" | "ts" | "t" | "isKorean" | "langTag">,
  hub: Pick<SeasonHub, "slug" | "title" | "name">,
  description: string,
) {
  const path = L.href(getSeasonHubPath(hub));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: L.ts(hub.title),
        url: absolutePageUrl(path),
        description,
        ...(L.isKorean ? {} : { inLanguage: L.langTag }),
      },
      buildBreadcrumbList([
        { name: L.t("nav.home"), path: L.href("/") },
        { name: L.t("season.breadcrumbEvents"), path: L.href("/events") },
        { name: L.ts(hub.name), path },
      ]),
    ],
  };
}
