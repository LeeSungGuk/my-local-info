"use client";

import Link from "@/components/SiteLink";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import BenefitCardGrid from "@/components/BenefitCardGrid";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import type { LocalizedBenefitCard } from "@/lib/i18n-view";
import { BENEFITS_CATALOG_KEYS, BENEFITS_MESSAGES, type BenefitsCatalogText } from "@/lib/messages/benefits";
import type { PublicBenefitsIndex, PublicBenefitSummary } from "@/lib/public-benefits";
import { ALL_DISTRICTS, ALL_FIELDS, buildBenefitCatalog, type BenefitFacets } from "@/lib/benefit-catalog";
import { sortBenefits } from "@/lib/benefit-utils";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getEndOfWeekInSeoul } from "@/lib/event-visibility";
import { isBenefitClosingThisWeek } from "@/lib/home-summary";

const INITIAL_VISIBLE_COUNT = 24;
const BENEFITS_INDEX_URL = "/data/benefits/index.json";
const BENEFIT_VIEWS = ["closing-this-week"];

const KOREAN_TEXT = Object.fromEntries(
  BENEFITS_CATALOG_KEYS.map((key) => [key, BENEFITS_MESSAGES[key]]),
) as BenefitsCatalogText;

// 외국어판 필터. 화면 글자, 분야·구 이름(한국어 값 → 그 언어 이름), 번역된 혜택 카드 파일 주소, 목록 주소를 받는다.
// 필터 값(주소의 district)은 한국어 그대로라 구 페이지가 넘긴 주소를 그대로 읽는다.
export interface BenefitsCatalogLocale {
  text: BenefitsCatalogText;
  labels: Record<string, string>;
  dataUrl: string;
  listPath: string;
  langTag: string;
}

interface BenefitQuery {
  view: string;
  district: string;
}

const EMPTY_QUERY: BenefitQuery = { view: "", district: "" };

type CatalogBenefit = PublicBenefitSummary | LocalizedBenefitCard;
type AllBenefits = { status: "idle" } | { status: "failed" } | { status: "ready"; benefits: CatalogBenefit[] };

const allBenefitsRequests = new Map<string, Promise<CatalogBenefit[]>>();

// 한국어는 공개 혜택 JSON을 받아 정렬하고, 외국어판은 빌드가 정렬해 둔 번역 카드 파일을 받는다.
function requestAllBenefits(dataUrl: string | undefined) {
  const url = dataUrl ?? BENEFITS_INDEX_URL;
  let request = allBenefitsRequests.get(url);
  if (!request) {
    request = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`혜택 데이터 응답 ${response.status}`);
        return response.json() as Promise<PublicBenefitsIndex | { items: LocalizedBenefitCard[] }>;
      })
      .then((index) => (dataUrl ? index.items : sortBenefits(index.items as PublicBenefitSummary[])))
      .catch((error: unknown) => {
        allBenefitsRequests.delete(url);
        throw error;
      });
    allBenefitsRequests.set(url, request);
  }
  return request;
}

// 필터를 쓰기 전에는 전체 데이터를 받지 않는다. 처음 필터를 쓸 때 공개 JSON을 한 번 받는다.
function useAllBenefits(enabled: boolean, dataUrl: string | undefined) {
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
    requestAllBenefits(dataUrl).then(
      (benefits) => active && setState({ status: "ready", benefits }),
      () => active && setState({ status: "failed" }),
    );
    return () => {
      active = false;
    };
  }, [enabled, state.status, dataUrl]);

  return { state, retry: () => setState({ status: "idle" }) };
}

// 서버가 그린 목록(children)은 정적 HTML에 들어간다. 주소의 필터 값은 브라우저에서만 읽으므로
// useSearchParams를 Suspense 안에 두고, 빌드 때는 필터 없는 화면을 fallback으로 그린다.
export default function BenefitsCatalog({
  facets,
  children,
  locale,
}: {
  facets: BenefitFacets;
  children: ReactNode;
  locale?: BenefitsCatalogLocale;
}) {
  const renderCatalog = (query: BenefitQuery) => (
    <CatalogView query={query} facets={facets} locale={locale}>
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

function CatalogView({
  query,
  facets,
  children,
  locale,
}: {
  query: BenefitQuery;
  facets: BenefitFacets;
  children: ReactNode;
  locale?: BenefitsCatalogLocale;
}) {
  const [selectedField, setSelectedField] = useState(ALL_FIELDS);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const m = locale?.text ?? KOREAN_TEXT;
  const labelOf = (value: string) =>
    value === ALL_FIELDS ? m["benefits.allFields"] : value === ALL_DISTRICTS ? m["benefits.allDistricts"] : (locale?.labels[value] ?? value);
  const listPath = locale?.listPath ?? "/benefits";
  const viewLabels: Record<string, string> = { "closing-this-week": m["benefits.viewClosing"] };
  const selectedView = BENEFIT_VIEWS.includes(query.view) ? query.view : "";
  const isFiltering = Boolean(selectedView || query.district) || selectedField !== ALL_FIELDS;
  const { state: allBenefits, retry } = useAllBenefits(isFiltering, locale?.dataUrl);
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
  const resultCountLabel = resultCount === null ? m["benefits.loading"] : formatMessage(m["benefits.count"], { count: resultCount });
  const mobileFilterSummary = [
    viewLabels[selectedView] ?? m["benefits.viewAll"],
    labelOf(selectedField),
    labelOf(selectedDistrict),
  ].join(" · ");
  const weekEndLabel = locale
    ? new Intl.DateTimeFormat(locale.langTag, { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${weekEnd}T00:00:00Z`))
    : weekEnd;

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
            <h2 className="text-xl font-bold text-gray-900">{m["benefits.filterHeading"]}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              {m["benefits.filterIntro"]}
            </p>
          </div>
          <div className="text-sm text-gray-500">
            {selectedField === ALL_FIELDS && selectedDistrict === ALL_DISTRICTS && resultCount !== null
              ? formatMessage(m["benefits.filterTotal"], { count: shownFacets.total })
              : resultCountLabel}
          </div>
        </div>

        {viewLabels[selectedView] ? (
          <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-4 text-sm leading-relaxed text-blue-800">
            {fillMessage(m["benefits.currentView"], { view: <strong key="view">{viewLabels[selectedView]}</strong> })}
            <Link href={listPath} className="ml-2 font-semibold underline underline-offset-4">
              {m["benefits.backToAll"]}
            </Link>
          </div>
        ) : null}

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{m["benefits.fieldLabel"]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shownFacets.fields.map((option) => (
              <FilterChip
                key={option.label}
                value={option.label}
                label={labelOf(option.label)}
                count={option.count}
                isActive={selectedField === option.label}
                onClick={selectField}
              />
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{m["benefits.regionLabel"]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shownFacets.districts.map((option) => (
              <FilterChip
                key={option.label}
                value={option.label}
                label={labelOf(option.label)}
                count={option.count}
                isActive={selectedDistrict === option.label}
                onClick={selectDistrict}
              />
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
          {m["benefits.filterNote"]}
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
          <p className="text-lg font-semibold text-gray-900">{m["benefits.loadFailedTitle"]}</p>
          <p className="mt-2 text-sm text-gray-600">{m["benefits.loadFailedBody"]}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            {m["benefits.retry"]}
          </button>
        </div>
      );
    }

    if (!catalog) {
      return (
        <div className="rounded-2xl border border-blue-100 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">{m["benefits.loadingTitle"]}</p>
          <p className="mt-2 text-sm text-gray-600">{m["benefits.loadingBody"]}</p>
        </div>
      );
    }

    if (catalog.results.length === 0 && selectedView === "closing-this-week" && catalog.total === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">{fillMessage(m["benefits.noClosingTitle"], { date: weekEndLabel })}</p>
          <p className="mt-2 text-sm text-gray-600">
            {m["benefits.noClosingBody"]}
          </p>
          <Link
            href={listPath}
            className="mt-6 inline-flex min-h-11 items-center rounded-full border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-700 transition-colors hover:border-blue-300 hover:bg-blue-50"
          >
            {m["benefits.seeAll"]}
          </Link>
        </div>
      );
    }

    if (catalog.results.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-white p-10 text-center">
          <p className="text-lg font-semibold text-gray-900">{m["benefits.noMatchTitle"]}</p>
          <p className="mt-2 text-sm text-gray-600">{m["benefits.noMatchBody"]}</p>
        </div>
      );
    }

    const visibleBenefits = catalog.results.slice(0, visibleCount);

    return (
      <>
        <BenefitCardGrid benefits={visibleBenefits} text={locale?.text} />
        {catalog.results.length > visibleCount ? (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + INITIAL_VISIBLE_COUNT)}
              className="inline-flex items-center rounded-full border border-blue-200 bg-white px-6 py-3 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:bg-blue-50"
            >
              {m["benefits.showMore"]}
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
            <p className="text-sm font-semibold text-slate-900">{m["benefits.mobileFilter"]}</p>
            <p className="mt-1 text-xs text-slate-500">
              {mobileFilterSummary} · {resultCountLabel}
            </p>
          </div>
          <span className="text-sm font-semibold text-blue-700">
            {isMobileFiltersOpen ? m["benefits.close"] : m["benefits.open"]}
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
            {labelOf(selectedField)} · {labelOf(selectedDistrict)}
          </p>
          <p className="text-sm text-slate-500">{resultCountLabel}</p>
        </div>

        {renderResults()}
      </div>
    </div>
  );
}

function FilterChip({
  value,
  label,
  count,
  isActive,
  onClick,
}: {
  value: string;
  label: string;
  count: number;
  isActive: boolean;
  onClick: (value: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(value)}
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
