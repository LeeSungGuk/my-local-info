import type { Metadata } from "next";
import { Suspense } from "react";
import SearchResultsView from "@/components/SearchResultsView";
import { NOINDEX_ROBOTS } from "@/lib/index-policy";
import { buildPageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "통합 검색",
    description: "서울시 행사, 혜택, 먹거리, 블로그를 한 번에 검색하세요.",
  }),
  robots: NOINDEX_ROBOTS,
};

export default function SearchPage() {
  return (
    <div className="site-page min-h-screen pb-16 pt-10 sm:pt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h1 className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
          서울 통합 검색
        </h1>
        <Suspense
          fallback={
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
              <p className="text-lg font-semibold text-slate-900">검색 화면을 준비하는 중입니다.</p>
              <p className="mt-2 text-sm text-slate-600">서울 통합 검색 인덱스를 불러오고 있습니다.</p>
            </div>
          }
        >
          <SearchResultsView />
        </Suspense>
      </div>
    </div>
  );
}
