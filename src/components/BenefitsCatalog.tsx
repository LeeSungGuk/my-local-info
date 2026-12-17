"use client";

import Link from "@/components/SiteLink";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import BenefitCardGrid from "@/components/BenefitCardGrid";
import type { PublicBenefitsIndex, PublicBenefitSummary } from "@/lib/public-benefits";
import { ALL_DISTRICTS, ALL_FIELDS, buildBenefitCatalog, type BenefitFacets } from "@/lib/benefit-catalog";
import { sortBenefits } from "@/lib/benefit-utils";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getEndOfWeekInSeoul } from "@/lib/event-visibility";
import { isBenefitClosingThisWeek } from "@/lib/home-summary";

const INITIAL_VISIBLE_COUNT = 24;
const BENEFITS_INDEX_URL = "/data/benefits/index.json";
const BENEFIT_VIEW_LABELS: Record<string, string> = {
  "closing-this-week": "이번 주 마감 혜택",
};

interface BenefitQuery {
  view: string;
  district: string;
}

const EMPTY_QUERY: BenefitQuery = { view: "", district: "" };

type AllBenefits = { status: "idle" } | { status: "failed" } | { status: "ready"; benefits: PublicBenefitSummary[] };

let allBenefitsRequest: Promise<PublicBenefitSummary[]> | null = null;

function requestAllBenefits() {
  allBenefitsRequest ??= fetch(BENEFITS_INDEX_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`혜택 데이터 응답 ${response.status}`);
      return response.json() as Promise<PublicBenefitsIndex>;
    })
    .then((index) => sortBenefits(index.items))
    .catch((error: unknown) => {
      allBenefitsRequest = null;
      throw error;
    });
  return allBenefitsRequest;
}

// 필터를 쓰기 전에는 전체 데이터를 받지 않는다. 처음 필터를 쓸 때 공개 JSON을 한 번 받는다.
function useAllBenefits(enabled: boolean) {
  const [state, setState] = useState<AllBenefits>({ status: "idle" });
  const [wasEnabled, setWasEnabled] = useState(enabled);

  // 받기에 실패한 뒤 필터를 껐다가 다시 쓰면 새로 받는다.
  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    if (!enabled && state.status === "failed") setState({ status: "idle" });
  }

  useEffect(() => {
    if (!enabled || state.status !== "idle") return;
    let active = true;
    requestAllBenefits().then(
      (benefits) => active && setState({ status: "ready", benefits }),
      () => active && setState({ status: "failed" }),
    );
    return () => {
      active = false;
    };
  }, [enabled, state.status]);

  return { state, retry: () => setState({ status: "idle" }) };
}

// 서버가 그린 목록(children)은 정적 HTML에 들어간다. 주소의 필터 값은 브라우저에서만 읽으므로
// useSearchParams를 Suspense 안에 두고, 빌드 때는 필터 없는 화면을 fallback으로 그린다.
export default function BenefitsCatalog({ facets, children }: { facets: BenefitFacets; children: ReactNode }) {
  const renderCatalog = (query: BenefitQuery) => (
    <CatalogView query={query} facets={facets}>
      {children}
    </CatalogView>
  );

  return (
    <Suspense fallback={renderCatalog(EMPTY_QUERY)}>
      <CatalogWithUrlQuery render={renderCatalog} />
    </Suspense>
  );
}

function CatalogWithUrlQuery({ render }: { render: (query: BenefitQuery) => ReactNode }) {
  const searchParams = useSearchParams();
  return render({ view: searchParams.get("view") ?? "", district: searchParams.get("district") ?? "" });
}

function CatalogView({ query, facets, children }: { query: BenefitQuery; facets: BenefitFacets; children: ReactNode }) {
  const [selectedField, setSelectedField] = useState(ALL_FIELDS);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const selectedView = BENEFIT_VIEW_LABELS[query.view] ? query.view : "";
  const isFiltering = Boolean(selectedView || query.district) || selectedField !== ALL_FIELDS;
  const { state: allBenefits, retry } = useAllBenefits(isFiltering);
  const today = getTodayInSeoul();
  const weekEnd = getEndOfWeekInSeoul(today);

  const catalog =
    isFiltering && allBenefits.status === "ready"
      ? buildBenefitCatalog(
          selectedView === "closing-this-week"
            ? allBenefits.benefits.filter((benefit) => isBenefitClosingThisWeek(benefit, today, weekEnd))
            : allBenefits.benefits,
          { field: selectedField, district: query.district },
        )
      : null;
  const shownFacets = catalog ?? facets;
  const selectedDistrict =
    catalog?.district ??
    (facets.districts.some((option) => option.label === query.district) ? query.district : ALL_DISTRICTS);
  const resultCount = catalog ? catalog.results.length : isFiltering ? null : facets.total;
  const resultCountLabel = resultCount === null ? "불러오는 중" : `${resultCount}건`;
  const mobileFilterSummary = [
    BENEFIT_VIEW_LABELS[selectedView] ?? "전체 혜택",
    selectedField,
    selectedDistrict,
  ].join(" · ");

  function selectField(field: string) {
    setSelectedField(field);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }

  function selectDistrict(district: string) {
    const nextParams = new URLSearchParams(window.location.search);

    if (district === ALL_DISTRICTS) {
      nextParams.delete("district");
    } else {
      nextParams.set("district", district);
    }

    const nextQuery = nextParams.toString();
    window.history.replaceState(null, "", nextQuery ? `${window.location.pathname}?${nextQuery}` : window.location.pathname);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }

  function renderFilterPanel() {
    return (
      <>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">분야와 지역으로 빠르게 보기</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              서울시와 자치구, 서울 공공기관이 제공하는 혜택만 모아두었습니다.
            </p>
          </div>
          <div className="text-sm text-gray-500">
            {selectedField === ALL_FIELDS && selectedDistrict === ALL_DISTRICTS && resultCount !== null
              ? `전체 ${shownFacets.total}건`
              : resultCountLabel}
          </div>
        </div>

        {BENEFIT_VIEW_LABELS[selectedView] ? (
          <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm leading-relaxed text-blue-800">
            현재 보기: <strong>{BENEFIT_VIEW_LABELS[selectedView]}</strong>
            <Link href="/benefits" className="ml-2 font-semibold underline underline-offset-4">
              전체로 돌아가기
            </Link>
          </div>
        ) : null}

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">분야</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shownFacets.fields.map((option) => (
              <FilterChip
                key={option.label}
                label={option.label}
                count={option.count}
                isActive={selectedField === option.label}
                onClick={selectField}
              />
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">지역</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shownFacets.districts.map((option) => (
              <FilterChip
                key={option.label}
                label={option.label}
                count={option.count}
                isActive={selectedDistrict === option.label}
                onClick={selectDistrict}
              />
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
          분야와 지역을 함께 좁히면 생활에 맞는 혜택을 더 빠르게 찾을 수 있습니다.
        </div>
      </>
    );
  }

  function renderResults() {
    if (!isFiltering) {
      return children;
    }

    if (allBenefits.status === "failed") {
      return (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">혜택 목록을 불러오지 못했습니다.</p>
          <p className="mt-2 text-sm text-gray-600">잠시 후 다시 시도해 주세요.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            다시 불러오기
          </button>
        </div>
      );
    }

    if (!catalog) {
      return (
        <div className="rounded-2xl border border-blue-100 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">혜택 목록을 불러오는 중입니다.</p>
          <p className="mt-2 text-sm text-gray-600">선택한 조건에 맞는 혜택을 찾고 있습니다.</p>
        </div>
      );
    }

    if (catalog.results.length === 0 && selectedView === "closing-this-week" && catalog.total === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">이번 주({weekEnd}까지) 마감되는 혜택이 없습니다.</p>
          <p className="mt-2 text-sm text-gray-600">
            마감일이 정해진 혜택이 많지 않습니다. 전체 혜택에서 상시 신청할 수 있는 혜택을 확인해 보세요.
          </p>
          <Link
            href="/benefits"
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            전체 혜택 보기
          </Link>
        </div>
      );
    }

    if (catalog.results.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">선택한 조건에 맞는 혜택이 없습니다.</p>
          <p className="mt-2 text-sm text-gray-600">다른 분야나 지역을 선택해 주세요.</p>
        </div>
      );
    }

    const visibleBenefits = catalog.results.slice(0, visibleCount);

    return (
      <>
        <BenefitCardGrid benefits={visibleBenefits} />
        {catalog.results.length > visibleCount ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + INITIAL_VISIBLE_COUNT)}
              className="inline-flex items-center rounded-full border border-blue-200 bg-white px-6 py-3 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:bg-blue-50"
            >
              혜택 더 보기
              <span className="ml-2 text-slate-400">
                {visibleBenefits.length}/{catalog.results.length}
              </span>
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          aria-expanded={isMobileFiltersOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.04)]"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">혜택 필터</p>
            <p className="mt-1 text-xs text-slate-500">
              {mobileFilterSummary} · {resultCountLabel}
            </p>
          </div>
          <span className="text-sm font-semibold text-blue-700">
            {isMobileFiltersOpen ? "닫기" : "열기"}
          </span>
        </button>
        {isMobileFiltersOpen ? (
          <aside className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-6">
            {renderFilterPanel()}
          </aside>
        ) : null}
      </div>

      <aside className="hidden h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-6 lg:block">
        {renderFilterPanel()}
      </aside>

      <div>
        <div className="mb-5 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            {selectedField} · {selectedDistrict}
          </p>
          <p className="text-sm text-slate-500">{resultCountLabel}</p>
        </div>

        {renderResults()}
      </div>
    </div>
  );
}

function FilterChip({
  label,
  count,
  isActive,
  onClick,
}: {
  label: string;
  count: number;
  isActive: boolean;
  onClick: (value: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(label)}
      aria-pressed={isActive}
      className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
        isActive
          ? "border-slate-950 bg-slate-950 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
      }`}
    >
      {label} {count}
    </button>
  );
}
