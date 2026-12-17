import { BUILD_PLACEHOLDER_SEGMENT } from "@/lib/deploy-files";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getAllFoodPlaces, getFoodIndex } from "@/lib/food";
import { getForeignPages } from "@/lib/i18n-pages";
import { buildLocalizedSearchIndex } from "@/lib/i18n-search";
import { getLocaleView } from "@/lib/i18n-view";
import { getAllPosts } from "@/lib/posts";
import { getBenefitsIndex } from "@/lib/public-benefits";
import { getEventsIndex } from "@/lib/seoul-events";

export const dynamic = "force-static";
export const dynamicParams = false;

// 외국어판 통합 검색과 홈 검색창이 받는 검색 목록(/{언어}/data/search.json). 번역된 항목만 담는다(i18n-search.ts).
// 통합 검색 외국어판이 있는 언어만 만든다. 홈 외국어판이 있는 언어는 통합 검색도 있다(i18n-pages.ts).
export function generateStaticParams() {
  const locales = [...new Set(getForeignPages().filter((page) => page.kind === "search").map((page) => page.localeCode))];
  return locales.length > 0 ? locales.map((lang) => ({ lang })) : [{ lang: BUILD_PLACEHOLDER_SEGMENT }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang === BUILD_PLACEHOLDER_SEGMENT) return Response.json({ generatedAt: "", counts: {}, items: [] });

  const [eventsIndex, benefitsIndex, foodIndex, foodPlaces] = await Promise.all([
    getEventsIndex(),
    getBenefitsIndex(),
    getFoodIndex(),
    getAllFoodPlaces(),
  ]);
  const generatedAt = [eventsIndex.source.collectedAt, benefitsIndex.source.collectedAt, foodIndex.source.collectedAt]
    .filter(Boolean)
    .sort()
    .at(-1);
  return Response.json(
    buildLocalizedSearchIndex(getLocaleView(lang), {
      events: eventsIndex.items,
      benefits: benefitsIndex.items,
      foodPlaces,
      posts: getAllPosts(),
      today: getTodayInSeoul(),
      generatedAt: generatedAt ?? "",
    }),
  );
}
