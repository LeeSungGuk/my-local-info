import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import BenefitsCatalog from "@/components/BenefitsCatalog";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getEndOfWeekInSeoul, isBenefitClosingThisWeek } from "@/lib/home-summary";
import { getAllBenefits } from "@/lib/public-benefits";
import { buildPageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "서울시 지원금·혜택",
  description:
    "공공데이터포털 대한민국 공공서비스(혜택) 정보를 기준으로 서울시와 자치구, 서울 공공기관 혜택을 확인하세요.",
});

export default async function BenefitsPage() {
  const benefits = await getAllBenefits();
  const today = getTodayInSeoul();
  const weekEnd = getEndOfWeekInSeoul(today);
  const hasClosingBenefits = benefits.some((benefit) => isBenefitClosingThisWeek(benefit, today, weekEnd));

  return (
    <div className="site-page min-h-screen">
      <section className="page-intro">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
            공공데이터포털 지원금·혜택
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            서울 생활에 도움이 되는 혜택을
            <br />
            더 편하게 찾아보세요
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-gray-600 sm:text-lg">
            일상에 바로 닿는 지원과 생활 혜택만 골라 한곳에 모았습니다.
            <br />
            분야와 지역을 함께 고르면 나에게 맞는 혜택을 더 빠르게 찾을 수 있습니다.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {hasClosingBenefits ? (
              <QuickLink href="/benefits?view=closing-this-week" label="이번 주 마감 혜택" />
            ) : null}
            <QuickLink href="/benefits" label="서울 전체 혜택 보기" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        {benefits.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-blue-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-gray-900">혜택 정보를 준비하고 있습니다.</h2>
            <p className="mt-3 text-gray-600">
              공공데이터포털 혜택 정보를 다시 받아오면 이곳에 표시됩니다. 그동안 서울 행사나 블로그 글을 둘러보세요.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <QuickLink href="/events" label="서울 행사 보기" />
              <QuickLink href="/blog" label="블로그 보기" />
            </div>
          </div>
        ) : (
          <Suspense fallback={<CatalogFallback message="혜택 목록을 불러오는 중입니다." />}>
            <BenefitsCatalog benefits={benefits} />
          </Suspense>
        )}
      </section>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-full border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50"
    >
      {label}
    </Link>
  );
}

function CatalogFallback({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-10 text-center">
      <p className="text-lg font-semibold text-gray-900">{message}</p>
      <p className="mt-2 text-sm text-gray-600">필터 조건을 준비하고 있습니다.</p>
    </div>
  );
}
