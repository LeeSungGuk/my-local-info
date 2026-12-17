"use client";

import Link from "@/components/SiteLink";
import LineIcon from "@/components/design/LineIcon";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import { pickSearchText, SEARCH_RESULTS_KEYS, type SearchResultsText } from "@/lib/messages/search";
import { filterSearchItems, getSearchDistricts, searchItems } from "@/lib/search-utils";
import type { SearchFilters, SearchIndexData, SearchIndexItem } from "@/lib/search-types";
import { getAllSituations } from "@/lib/situations";

const SITUATIONS = getAllSituations();

// 외국어판 검색 화면의 글자, 그 언어의 검색 목록 주소, 결과가 없을 때 보여 줄 상황별 가이드(이름·주소)
export interface SearchResultsLocale {
  text: SearchResultsText;
  indexUrl: string;
  situations: { slug: string; href: string; title: string }[];
}

const KOREAN_TEXT = pickSearchText(SEARCH_RESULTS_KEYS);
// 지역 필터를 고르지 않은 값. 주소에는 넣지 않고 화면에는 "전체 지역" 글자로 보인다.
const ALL_DISTRICTS = "전체 지역";

const EMPTY_INDEX: SearchIndexData = {
  generatedAt: "",
  counts: {
    event: 0,
    benefit: 0,
    food: 0,
    blog: 0,
  },
  items: [],
};

const SEARCH_TYPE_OPTIONS = [
  { labelKey: "search.typeAll", value: "all" },
  { labelKey: "search.typeEvent", value: "event" },
  { labelKey: "search.typeBenefit", value: "benefit" },
  { labelKey: "search.typeFood", value: "food" },
  { labelKey: "search.typeBlog", value: "blog" },
] as const;

function typeClassName(type: SearchIndexItem["type"]) {
  switch (type) {
    case "event":
      return "bg-sky-100 text-sky-700";
    case "benefit":
      return "bg-blue-100 text-blue-700";
    case "food":
      return "bg-emerald-100 text-emerald-700";
    case "blog":
      return "bg-indigo-100 text-indigo-700";
  }
}

function cardAccentClassName(type: SearchIndexItem["type"]) {
  switch (type) {
    case "event":
      return "from-sky-400 to-blue-500";
    case "benefit":
      return "from-blue-400 to-indigo-500";
    case "food":
      return "from-emerald-400 to-teal-500";
    case "blog":
      return "from-cyan-400 to-sky-500";
  }
}

export default function SearchResultsView({ locale }: { locale?: SearchResultsLocale }) {
  const m = locale?.text ?? KOREAN_TEXT;
  const indexUrl = locale?.indexUrl ?? "/data/search/index.json";
  const situations = locale?.situations ?? SITUATIONS;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [index, setIndex] = useState<SearchIndexData>(EMPTY_INDEX);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    fetch(indexUrl)
      .then((response) => response.json())
      .then((data: SearchIndexData) => {
        if (isMounted) {
          setIndex(data);
        }
      })
      .catch(() => {
        if (isMounted) {
          setIndex(EMPTY_INDEX);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [indexUrl]);

  const filters: SearchFilters = {
    query: searchParams.get("q") || "",
    type: (searchParams.get("type") as SearchFilters["type"]) || "all",
    district: searchParams.get("district") || ALL_DISTRICTS,
    activeOnly: searchParams.get("active") !== "0",
  };

  const { items: results, matchMode } = searchItems(index.items, filters);
  const districtBaseItems = filterSearchItems(index.items, {
    ...filters,
    district: ALL_DISTRICTS,
  });
  const districts = getSearchDistricts(districtBaseItems);
  const hasQuery = filters.query.trim().length > 0;
  const selectedTypeOption = SEARCH_TYPE_OPTIONS.find((option) => option.value === filters.type);
  const selectedTypeLabel = m[selectedTypeOption?.labelKey ?? "search.typeAll"];
  const districtLabel = (district: string) => (district === ALL_DISTRICTS ? m["search.allDistricts"] : district);
  const activeSummaryItems = [
    hasQuery ? formatMessage(m["search.summaryQuery"], { query: filters.query }) : m["search.summaryNoQuery"],
    formatMessage(m["search.summaryType"], { type: filters.type === "all" ? m["search.typeAll"] : selectedTypeLabel }),
    formatMessage(m["search.summaryDistrict"], {
      district: filters.district === ALL_DISTRICTS ? m["search.typeAll"] : filters.district,
    }),
    filters.activeOnly ? m["search.summaryActive"] : m["search.summaryAllStates"],
  ];
  const mobileFilterSummary = [
    filters.type === "all" ? m["search.mobileAllTypes"] : selectedTypeLabel,
    districtLabel(filters.district),
    filters.activeOnly ? m["search.mobileActive"] : m["search.mobileAllStates"],
  ].join(" · ");

  function updateParams(next: Partial<SearchFilters>) {
    const params = new URLSearchParams(searchParams.toString());

    const nextQuery = next.query ?? filters.query;
    const nextType = next.type ?? filters.type;
    const nextDistrict = next.district ?? filters.district;
    const nextActiveOnly = next.activeOnly ?? filters.activeOnly;

    if (nextQuery) {
      params.set("q", nextQuery);
    } else {
      params.delete("q");
    }

    if (nextType && nextType !== "all") {
      params.set("type", nextType);
    } else {
      params.delete("type");
    }

    if (nextDistrict && nextDistrict !== ALL_DISTRICTS) {
      params.set("district", nextDistrict);
    } else {
      params.delete("district");
    }

    if (nextActiveOnly) {
      params.delete("active");
    } else {
      params.set("active", "0");
    }

    const queryString = params.toString();
    setIsMobileFiltersOpen(false);
    router.replace(queryString ? `${pathname}?${queryString}` : pathname);
  }

  function renderFilterPanel() {
    return (
      <>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            updateParams({ query: String(formData.get("query") || "").trim() });
          }}
        >
          <label htmlFor="search-results-query" className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
            {m["search.queryLabel"]}
          </label>
          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3 rounded-xl bg-white px-3 py-3 text-slate-400 shadow-sm ring-1 ring-slate-200/70 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#80573c]">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z"
                />
              </svg>
              <input
                id="search-results-query"
                key={filters.query}
                name="query"
                type="search"
                defaultValue={filters.query}
                placeholder={m["search.queryPlaceholder"]}
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <button
              type="submit"
              className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
            >
              {m["search.submit"]}
            </button>
          </div>
        </form>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{m["search.typeHeading"]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SEARCH_TYPE_OPTIONS.map((option) => {
              const isActive = filters.type === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateParams({ type: option.value as SearchFilters["type"] })}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                  }`}
                >
                  {m[option.labelKey]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{m["search.districtHeading"]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[ALL_DISTRICTS, ...districts].map((district) => {
              const isActive = filters.district === district;

              return (
                <button
                  key={district}
                  type="button"
                  onClick={() => updateParams({ district })}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  }`}
                >
                  {districtLabel(district)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={filters.activeOnly}
              onChange={(event) => updateParams({ activeOnly: event.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-sky-600"
            />
            {m["search.activeOnly"]}
          </label>
        </div>
      </>
    );
  }

  return (
    <>
      <header className={hasQuery ? "mb-5" : "mb-10"}>
        {hasQuery ? (
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
            {m["search.leadWithQuery"]}
          </p>
        ) : (
          <>
            <p className="mt-5 text-balance text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              {m["search.introLine1"]}
              <br />
              {m["search.introLine2"]}
            </p>
            <p className="mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
              {m["search.lead"]}
            </p>
          </>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          aria-expanded={isMobileFiltersOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.04)]"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">{m["search.filters"]}</p>
            <p className="mt-1 text-xs text-slate-500">{mobileFilterSummary}</p>
          </div>
          <span className="text-sm font-semibold text-sky-700">
            {isMobileFiltersOpen ? m["search.close"] : m["search.open"]}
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
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_8px_24px_rgba(15,23,42,0.04)] sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-sky-700">
                {hasQuery ? m["search.currentQuery"] : m["search.title"]}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {!hasQuery ? (
                  m["search.emptyHeading"]
                ) : locale ? (
                  fillMessage(m["search.resultsFor"], {
                    query: (
                      <Fragment key="query">
                        <span className="text-slate-500">“</span>
                        {filters.query}
                        <span className="text-slate-500">”</span>
                      </Fragment>
                    ),
                  })
                ) : (
                  <>
                    <span className="text-slate-500">“</span>
                    {filters.query}
                    <span className="text-slate-500">”</span> 검색 결과
                  </>
                )}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {m["search.description"]}
              </p>
            </div>
            <div className="rounded-2xl bg-sky-50 px-4 py-3 text-right text-sm font-semibold text-sky-700">
              {fillMessage(m["search.resultCount"], { count: results.length })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {activeSummaryItems.map((item) => (
              <span
                key={item}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600"
              >
                {item}
              </span>
            ))}
          </div>

          {hasQuery && matchMode === "partial" ? (
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {m["search.partial"]}
            </p>
          ) : null}
        </div>

        {!filters.query.trim() ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="text-lg font-semibold text-slate-900">{m["search.promptTitle"]}</p>
            <p className="mt-2 text-sm text-slate-600">
              {m["search.promptExample"]}
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="text-lg font-semibold text-slate-900">{m["search.noResultsTitle"]}</p>
            <p className="mt-2 text-sm text-slate-600">
              {m["search.noResultsBody"]}
            </p>
            <p className="mt-6 text-sm font-semibold text-slate-700">{m["search.situationsHeading"]}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {situations.map((situation) => (
                <Link
                  key={situation.slug}
                  href={situation.href}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:border-sky-200 hover:text-sky-700"
                >
                  {situation.title}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2 md:gap-6">
            {results.map((item) => (
              <article
                key={`${item.type}-${item.id}`}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(64,48,31,0.08)]"
              >
                <div className={`h-px bg-gradient-to-r ${cardAccentClassName(item.type)}`} />
                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${typeClassName(item.type)}`}
                    >
                      {item.typeLabel}
                    </span>
                    {item.category ? (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {item.category}
                      </span>
                    ) : null}
                    {item.district ? (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {item.district}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-4 text-xl font-bold leading-snug text-slate-900">{item.title}</h3>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{item.summary}</p>

                  {item.provider || item.venue || item.dateLabel ? (
                    <ul className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-600">
                      {item.provider || item.venue ? (
                        <li className="flex items-start gap-2">
                          <LineIcon name="building" className="mt-0.5 h-4 w-4 text-sky-600" />
                          <span>{item.provider || item.venue}</span>
                        </li>
                      ) : null}
                      {item.dateLabel ? (
                        <li className="flex items-start gap-2">
                          <LineIcon name="calendar" className="mt-0.5 h-4 w-4 text-sky-600" />
                          <span>{item.dateLabel}</span>
                        </li>
                      ) : null}
                    </ul>
                  ) : null}

                  <div className="mt-6 flex items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {item.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                          #{tag}
                        </span>
                      ))}
                    </div>
                    {item.isExternal ? (
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-sky-700 hover:text-sky-800"
                      >
                        {m["search.mapLink"]}
                      </a>
                    ) : (
                      <Link href={item.href} className="text-sm font-semibold text-sky-700 hover:text-sky-800">
                        {m["search.readMore"]}
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      </div>
    </>
  );
}
