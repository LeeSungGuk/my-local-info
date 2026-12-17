import type { Metadata } from "next";
import type { ComponentType } from "react";
import AboutView, { buildAboutMetadata } from "@/components/pages/AboutView";
import BenefitsView, { buildBenefitsMetadata } from "@/components/pages/BenefitsView";
import BlogListView, { buildBlogListMetadata } from "@/components/pages/BlogListView";
import ContactView, { buildContactMetadata } from "@/components/pages/ContactView";
import DisclosureView, { buildDisclosureMetadata } from "@/components/pages/DisclosureView";
import DistrictFoodView, { buildDistrictFoodMetadata } from "@/components/pages/DistrictFoodView";
import DistrictsView, { buildDistrictsMetadata } from "@/components/pages/DistrictsView";
import DistrictView, { buildDistrictMetadata } from "@/components/pages/DistrictView";
import EventsView, { buildEventsMetadata } from "@/components/pages/EventsView";
import EventView, { buildEventMetadata } from "@/components/pages/EventView";
import FoodView, { buildFoodMetadata } from "@/components/pages/FoodView";
import HomeView, { buildHomeMetadata } from "@/components/pages/HomeView";
import NoticeView, { buildNoticeMetadata } from "@/components/pages/NoticeView";
import PostView, { buildPostMetadata } from "@/components/pages/PostView";
import PrivacyView, { buildPrivacyMetadata } from "@/components/pages/PrivacyView";
import SearchView, { buildSearchMetadata } from "@/components/pages/SearchView";
import SeasonHubView, { buildSeasonHubMetadata } from "@/components/pages/SeasonHubView";
import SituationView, { buildSituationMetadata } from "@/components/pages/SituationView";
import { BUILD_PLACEHOLDER_SEGMENT } from "@/lib/deploy-files";
import { findForeignPage, getForeignPages } from "@/lib/i18n-pages";
import { isForeignKindIndexed, NOINDEX_ROBOTS, withNoindex } from "@/lib/index-policy";

// 외국어판 페이지 하나가 모든 외국어 주소를 맡는다. 페이지 종류마다 한국어판과 같은 화면(View)을 그 언어로 그린다.
// koreanPath는 그 페이지의 한국어 주소("/districts/jongno/")로, 구·시즌 허브처럼 주소마다 다른 페이지가 무엇을 그릴지 정한다.
export const dynamicParams = false;

interface PageView {
  View: ComponentType<{ localeCode: string; koreanPath: string }>;
  metadata: (localeCode: string, koreanPath: string) => Metadata | Promise<Metadata>;
}

const PAGE_VIEWS: Record<string, PageView> = {
  about: { View: AboutView, metadata: buildAboutMetadata },
  contact: { View: ContactView, metadata: buildContactMetadata },
  disclosure: { View: DisclosureView, metadata: buildDisclosureMetadata },
  notice: { View: NoticeView, metadata: buildNoticeMetadata },
  privacy: { View: PrivacyView, metadata: buildPrivacyMetadata },
  districts: { View: DistrictsView, metadata: buildDistrictsMetadata },
  district: { View: DistrictView, metadata: buildDistrictMetadata },
  season: { View: SeasonHubView, metadata: buildSeasonHubMetadata },
  situation: { View: SituationView, metadata: buildSituationMetadata },
  events: { View: EventsView, metadata: buildEventsMetadata },
  event: { View: EventView, metadata: buildEventMetadata },
  benefits: { View: BenefitsView, metadata: buildBenefitsMetadata },
  blog: { View: BlogListView, metadata: buildBlogListMetadata },
  post: { View: PostView, metadata: buildPostMetadata },
  food: { View: FoodView, metadata: buildFoodMetadata },
  "district-food": { View: DistrictFoodView, metadata: buildDistrictFoodMetadata },
  home: { View: HomeView, metadata: buildHomeMetadata },
  search: { View: SearchView, metadata: buildSearchMetadata },
};

type PageParams = Promise<{ lang: string; path?: string[] }>;

function toKoreanPath(path: string[] = []) {
  return path.length === 0 ? "/" : `/${path.map((segment) => decodeURIComponent(segment)).join("/")}/`;
}

export function generateStaticParams() {
  const pages = getForeignPages().filter((page) => page.kind in PAGE_VIEWS);
  if (pages.length === 0) return [{ lang: BUILD_PLACEHOLDER_SEGMENT, path: [] }];
  return pages.map((page) => ({ lang: page.localeCode, path: page.koreanPath.split("/").filter(Boolean) }));
}

// 색인 설정에서 끈 언어·종류의 외국어판은 noindex이고 hreflang이 없다(index-policy-config.ts).
export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  const { lang, path } = await params;
  const page = findForeignPage(lang, toKoreanPath(path));
  const view = page ? PAGE_VIEWS[page.kind] : undefined;
  if (!page || !view) return { robots: NOINDEX_ROBOTS };
  const metadata = await view.metadata(lang, page.koreanPath);
  return isForeignKindIndexed(page.localeCode, page.kind) ? metadata : withNoindex(metadata);
}

export default async function ForeignPage({ params }: { params: PageParams }) {
  const { lang, path } = await params;
  const page = findForeignPage(lang, toKoreanPath(path));
  const view = page ? PAGE_VIEWS[page.kind] : undefined;
  if (!page || !view) return null;
  return <view.View localeCode={lang} koreanPath={page.koreanPath} />;
}
