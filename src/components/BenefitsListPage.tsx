import Link from "@/components/SiteLink";
import BenefitCardGrid from "@/components/BenefitCardGrid";
import BenefitsCatalog from "@/components/BenefitsCatalog";
import ListPagination from "@/components/ListPagination";
import { ALL_DISTRICTS, ALL_FIELDS, buildBenefitCatalog } from "@/lib/benefit-catalog";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getEndOfWeekInSeoul } from "@/lib/event-visibility";
import { isBenefitClosingThisWeek } from "@/lib/home-summary";
import { BENEFIT_LIST_PAGES, getListPageItems, getPageCount } from "@/lib/list-pagination";
import type { PublicBenefitSummary } from "@/lib/public-benefits";

interface BenefitsListPageProps {
  benefits: PublicBenefitSummary[];
  currentPage: number;
}

export default function BenefitsListPage({ benefits, currentPage }: BenefitsListPageProps) {
  const today = getTodayInSeoul();
  const weekEnd = getEndOfWeekInSeoul(today);
  const hasClosingBenefits = benefits.some((benefit) => isBenefitClosingThisWeek(benefit, today, weekEnd));
  const pageCount = getPageCount(BENEFIT_LIST_PAGES, benefits.length);
  const { total, fields, districts } = buildBenefitCatalog(benefits, { field: ALL_FIELDS, district: ALL_DISTRICTS });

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
          <BenefitsCatalog facets={{ total, fields, districts }}>
            <BenefitCardGrid benefits={getListPageItems(BENEFIT_LIST_PAGES, benefits, currentPage)} />
            {pageCount > 1 ? (
              <ListPagination
                list={BENEFIT_LIST_PAGES}
                currentPage={currentPage}
                pageCount={pageCount}
                label="혜택 목록 페이지"
              />
            ) : null}
          </BenefitsCatalog>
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
