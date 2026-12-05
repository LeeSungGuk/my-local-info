import type { MetadataRoute } from "next";
import {
  getDistrictIndexVerdicts,
  getDistrictSitemapPaths,
  HUB_INDEX_MIN_BENEFITS,
  type DistrictIndexVerdict,
} from "@/lib/districts";
import { getAllSituations } from "@/lib/situations";
import { getSeasonHubSitemapPaths } from "@/lib/season-hubs";
import { getAllPosts } from "@/lib/posts";
import { getBenefitsIndex } from "@/lib/public-benefits";
import { filterVisibleEvents, getTodayInSeoul } from "@/lib/event-visibility";
import { getEventById, getEventsIndex } from "@/lib/seoul-events";
import { absolutePageUrl } from "@/lib/site-config";
import { BENEFIT_LIST_PAGES, BLOG_LIST_PAGES, getExtraPageNumbers, getListPagePath } from "@/lib/list-pagination";

export const dynamic = "force-static";

interface SitemapPage {
  path: string;
  lastModified?: string;
}

function toSitemapEntry({ path, lastModified }: SitemapPage): MetadataRoute.Sitemap[number] {
  const url = absolutePageUrl(path);
  return lastModified ? { url, lastModified } : { url };
}

function getLatestDate(values: Array<string | undefined>) {
  return values.filter((value): value is string => Boolean(value)).sort().at(-1);
}

// 기준선 근처(20~24건) 구는 데이터가 조금만 줄어도 noindex로 바뀌므로 로그에 따로 표시한다.
function logDistrictVerdicts(verdicts: DistrictIndexVerdict[]) {
  const lines = verdicts.map(({ district, benefitCount, indexed }) => {
    const nearThreshold =
      !district.guide && benefitCount >= HUB_INDEX_MIN_BENEFITS && benefitCount < HUB_INDEX_MIN_BENEFITS + 5;
    return `  ${district.name} ${district.slug} ${district.guide ? "가이드" : "허브"} 혜택 ${benefitCount}건 ${indexed ? "index" : "noindex"}${nearThreshold ? " (기준선 근처)" : ""}`;
  });
  const indexedCount = verdicts.filter(({ indexed }) => indexed).length;

  console.log(
    `[district-index] 구 페이지 색인 판정 (가이드 없는 구 기준: 혜택 ${HUB_INDEX_MIN_BENEFITS}건 이상 + 소개 문장) index ${indexedCount} / noindex ${verdicts.length - indexedCount}\n${lines.join("\n")}`,
  );
}

// lastmod는 실제 콘텐츠 날짜만 쓰고, 근거 날짜가 없는 페이지는 생략한다.
// 혜택 상세는 공공데이터 원문 위주라 noindex로 두고 사이트맵에서 뺀다 (docs/works/seo_indexing_fixes/plan.md).
// 끝난 행사는 수집 때 지우지만, 수집 뒤 날짜가 바뀐 빌드에서도 빠지도록 빌드 날짜(한국시간)로 다시 거른다.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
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
  logDistrictVerdicts(districtVerdicts);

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

  return pages.map(toSitemapEntry);
}
