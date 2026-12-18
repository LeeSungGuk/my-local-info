import { getDistrictIndexVerdicts, getDistrictSitemapPaths, type DistrictIndexVerdict } from "@/lib/districts";
import { getAllSituations } from "@/lib/situations";
import { getSeasonHubSitemapPaths } from "@/lib/season-hubs";
import { getAllPosts } from "@/lib/posts";
import { getBenefitsIndex } from "@/lib/public-benefits";
import { filterVisibleEvents, getTodayInSeoul } from "@/lib/event-visibility";
import { getEventById, getEventsIndex } from "@/lib/seoul-events";
import { BENEFIT_LIST_PAGES, BLOG_LIST_PAGES, getExtraPageNumbers, getListPagePath } from "@/lib/list-pagination";
import { addLanguageVersions } from "@/lib/i18n-pages";
import { WEEKEND_PATH } from "@/lib/weekend";

// 색인 기준은 이 파일 한 곳에서 정한다. NOINDEX_ROBOTS를 쓰는 페이지는 getSitemapPages에 넣지 않는다.
// 외국어판은 한국어판을 따른다: 한국어판이 사이트맵에 있을 때만 넣고, 한국어판이 noindex면 외국어판도 noindex다.
// 외국어판을 언어·페이지 종류별로 아직 색인하지 않는 설정은 index-policy-config.ts의 FOREIGN_INDEX_POLICY에 있다.
// 빌드 뒤 scripts/check-build-output.js가 out/ 기준으로 둘이 겹치지 않는지, hreflang 쌍이 색인 페이지끼리인지 확인한다.
export { FOREIGN_INDEX_POLICY, isForeignKindIndexed, NOINDEX_ROBOTS, withNoindex } from "@/lib/index-policy-config";

export interface SitemapPage {
  path: string;
  lastModified?: string;
  // 언어별 주소(hreflang). 외국어판이 있는 페이지만 있다.
  alternates?: Record<string, string>;
}

function getLatestDate(values: Array<string | undefined>) {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1);
}

// lastmod는 실제 콘텐츠 날짜만 쓰고, 근거 날짜가 없는 페이지는 생략한다.
// 혜택 상세는 공공데이터 원문 위주라 noindex로 두고 넣지 않는다 (docs/works/seo_indexing_fixes/plan.md).
// 끝난 행사는 수집 때 지우지만, 수집 뒤 날짜가 바뀐 빌드에서도 빠지도록 빌드 날짜(한국시간)로 다시 거른다.
export async function getSitemapPages(): Promise<{ pages: SitemapPage[]; districtVerdicts: DistrictIndexVerdict[] }> {
  const [eventsIndex, benefitsIndex] = await Promise.all([
    getEventsIndex(),
    getBenefitsIndex(),
  ]);
  const posts = getAllPosts();
  const events = await Promise.all(
    filterVisibleEvents(eventsIndex.items, getTodayInSeoul()).map(async (event) => ({
      id: event.id,
      registeredAt: (await getEventById(event.id))?.registeredAt,
    })),
  );

  const districtVerdicts = getDistrictIndexVerdicts(benefitsIndex.items);

  const blogLastModified = getLatestDate(posts.map((post) => post.updatedAt || post.date));
  const eventsLastModified = getLatestDate(events.map((event) => event.registeredAt));
  const benefitsLastModified = getLatestDate(
    benefitsIndex.items.map((benefit) => benefit.updatedAt || benefit.registeredAt),
  );

  const pages: SitemapPage[] = [
    {
      path: "/",
      lastModified: getLatestDate([blogLastModified, eventsLastModified, benefitsLastModified]),
    },
    { path: "/blog", lastModified: blogLastModified },
    // 새 글이 올라오면 모든 목록 페이지의 글이 한 칸씩 밀리므로 최신 글 날짜를 쓴다.
    ...getExtraPageNumbers(BLOG_LIST_PAGES, posts.length).map((page) => ({
      path: getListPagePath(BLOG_LIST_PAGES, page),
      lastModified: blogLastModified,
    })),
    { path: "/events", lastModified: eventsLastModified },
    // 이번 주말 서울은 빌드한 날로 주말을 고르는 한국어 전용 페이지라 근거 날짜(lastmod)를 두지 않는다.
    { path: WEEKEND_PATH },
    { path: "/benefits", lastModified: benefitsLastModified },
    // 혜택 상세는 사이트맵에 없으므로, 상세 링크를 모두 담은 목록 페이지를 넣는다.
    ...getExtraPageNumbers(BENEFIT_LIST_PAGES, benefitsIndex.items.length).map((page) => ({
      path: getListPagePath(BENEFIT_LIST_PAGES, page),
      lastModified: benefitsLastModified,
    })),
    { path: "/food" },
    ...getDistrictSitemapPaths(districtVerdicts).map((path) => ({ path })),
    ...getAllSituations().map((situation) => ({ path: situation.href })),
    ...getSeasonHubSitemapPaths().map((path) => ({ path })),
    ...events.map((event) => ({
      path: `/events/${event.id}`,
      lastModified: event.registeredAt,
    })),
    ...posts.map((post) => ({
      path: `/blog/${post.slug}`,
      lastModified: post.updatedAt || post.date,
    })),
  ];

  return { pages: addLanguageVersions(pages), districtVerdicts };
}
