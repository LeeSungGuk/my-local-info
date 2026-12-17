import type { Metadata } from "next";
import { Suspense } from "react";
import SearchResultsView from "@/components/SearchResultsView";
import { localizePath } from "@/lib/i18n-locales";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, pickMessages } from "@/lib/i18n-view";
import { withNoindex } from "@/lib/index-policy";
import { SEARCH_RESULTS_KEYS } from "@/lib/messages/search";
import { getAllSituations } from "@/lib/situations";

export const SEARCH_PATH = "/search/";

// 통합 검색은 모든 언어에서 noindex다(검색 결과 페이지). 언어 메뉴는 메뉴용 meta로 다른 언어판을 찾는다.
export function buildSearchMetadata(localeCode: string): Metadata {
  const { t } = getLocaleView(localeCode);
  return withNoindex(
    buildLocalizedPageMetadata(localeCode, SEARCH_PATH, {
      title: t("search.title"),
      description: t("search.metaDescription"),
    }),
  );
}

// 통합 검색(/search/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 그 언어의 검색 목록(/{언어}/data/search.json, 번역된 항목만)을 받는다.
export default function SearchView({ localeCode }: { localeCode: string }) {
  const L = getLocaleView(localeCode);
  const { t, ts } = L;

  return (
    <div className="site-page min-h-screen pb-16 pt-10 sm:pt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h1 className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
          {t("search.heading")}
        </h1>
        <Suspense
          fallback={
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
              <p className="text-lg font-semibold text-slate-900">{t("search.loadingTitle")}</p>
              <p className="mt-2 text-sm text-slate-600">{t("search.loadingBody")}</p>
            </div>
          }
        >
          {L.isKorean ? (
            <SearchResultsView />
          ) : (
            <SearchResultsView
              locale={{
                text: pickMessages(t, SEARCH_RESULTS_KEYS),
                indexUrl: localizePath(localeCode, "/data/search.json"),
                situations: getAllSituations().map((situation) => ({
                  slug: situation.slug,
                  href: L.href(situation.href),
                  title: ts(situation.title),
                })),
              }}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
}
