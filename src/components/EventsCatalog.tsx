"use client";

import Link from "@/components/SiteLink";
import LineIcon from "@/components/design/LineIcon";
import EventPoster from "./design/EventPoster";
import { useMemo, useState, useSyncExternalStore } from "react";
import { isIndoorEvent } from "@/lib/home-summary";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import type { LocalizedEventListItem } from "@/lib/i18n-view";
import { EVENTS_CATALOG_KEYS, EVENTS_MESSAGES, type EventsCatalogText } from "@/lib/messages/events";

interface EventItem {
  id: string;
  title: string;
  category: string;
  district: string;
  venue: string;
  startDate: string;
  endDate: string;
  fee: string;
  isFree: boolean;
  summary: string;
  imageUrl?: string;
  // 운영 시간의 한국어 원문으로 정하므로 서버가 넘긴다. 외국어판의 운영 시간은 번역문이다.
  isOpenToday: boolean;
}

// 외국어판 행사는 번역한 칸과 함께 구 이름, 실내 여부, 그 언어의 기간 표기를 들고 온다(i18n-view.ts). 구는 필터 값이라 한국어 그대로다.
type CatalogEvent = EventItem & Partial<LocalizedEventListItem>;

// 외국어판 필터의 화면 글자와 목록 주소
export interface EventsCatalogLocale {
  text: EventsCatalogText;
  listPath: string;
  // 기준 날짜를 그 언어 표기로
  todayLabel: string;
}

const ALL_DISTRICTS = "전체";
const KOREAN_TEXT = Object.fromEntries(EVENTS_CATALOG_KEYS.map((key) => [key, EVENTS_MESSAGES[key]])) as EventsCatalogText;
const URL_CHANGE_EVENT = "events-catalog-url-change";

function subscribeToSearchParams(callback: () => void) {
  window.addEventListener("popstate", callback);
  window.addEventListener(URL_CHANGE_EVENT, callback);

  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(URL_CHANGE_EVENT, callback);
  };
}

function getSearchParamsSnapshot() {
  return window.location.search;
}

function getServerSearchParamsSnapshot() {
  return "";
}

function formatEventPeriod(event: Pick<EventItem, "startDate" | "endDate">) {
  if (!event.startDate && !event.endDate) {
    return "일정 정보 없음";
  }

  if (event.startDate && event.endDate && event.startDate !== event.endDate) {
    return `${event.startDate} ~ ${event.endDate}`;
  }

  return event.startDate || event.endDate;
}

export default function EventsCatalog({
  events,
  today,
  locale,
}: {
  events: CatalogEvent[];
  today: string;
  locale?: EventsCatalogLocale;
}) {
  const m = locale?.text ?? KOREAN_TEXT;
  const listPath = locale?.listPath ?? "/events";
  const todayLabel = locale?.todayLabel ?? today;
  const viewLabels: Record<string, string> = {
    ongoing: m["events.viewOngoing"],
    free: m["events.viewFree"],
    indoor: m["events.viewIndoor"],
  };
  const [pagination, setPagination] = useState({
    filterKey: "",
    visibleCount: 24,
  });
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const searchParamsSnapshot = useSyncExternalStore(
    subscribeToSearchParams,
    getSearchParamsSnapshot,
    getServerSearchParamsSnapshot,
  );
  const searchParams = useMemo(
    () => new URLSearchParams(searchParamsSnapshot),
    [searchParamsSnapshot],
  );

  const selectedView = searchParams.get("view") || "";
  const baseEvents = events.filter((event) => {
    if (selectedView === "ongoing") {
      return event.isOpenToday;
    }

    if (selectedView === "free") {
      return event.isFree;
    }

    if (selectedView === "indoor") {
      return event.isIndoor ?? isIndoorEvent(event);
    }

    return true;
  });

  const districtCounts = baseEvents.reduce<Record<string, number>>((acc, event) => {
    acc[event.district] = (acc[event.district] || 0) + 1;
    return acc;
  }, {});

  const districts = Object.keys(districtCounts).sort((a, b) => a.localeCompare(b, "ko"));
  const districtLabels = new Map(events.map((event) => [event.district, event.districtLabel ?? event.district]));
  const districtLabel = (district: string) =>
    district === ALL_DISTRICTS ? m["events.allDistricts"] : (districtLabels.get(district) ?? district);
  const districtParam = searchParams.get("district") || ALL_DISTRICTS;
  const selectedDistrict = districtParam === ALL_DISTRICTS || districtCounts[districtParam]
    ? districtParam
    : ALL_DISTRICTS;
  const filterKey = `${selectedView}:${selectedDistrict}`;
  const visibleCount =
    pagination.filterKey === filterKey ? pagination.visibleCount : 24;

  const filteredEvents =
    selectedDistrict === ALL_DISTRICTS
      ? baseEvents
      : baseEvents.filter((event) => event.district === selectedDistrict);
  const visibleEventsToRender = filteredEvents.slice(0, visibleCount);
  const hasMoreEvents = filteredEvents.length > visibleCount;
  const selectedDistrictName = selectedDistrict === ALL_DISTRICTS ? m["events.allSeoul"] : districtLabel(selectedDistrict);
  const mobileFilterSummary = [
    viewLabels[selectedView] ?? m["events.viewAll"],
    selectedDistrictName,
    formatMessage(m["events.count"], { count: filteredEvents.length }),
  ].join(" · ");

  function selectDistrict(nextDistrict: string) {
    const nextParams = new URLSearchParams(window.location.search);

    if (nextDistrict === ALL_DISTRICTS) {
      nextParams.delete("district");
    } else {
      nextParams.set("district", nextDistrict);
    }

    const nextQuery = nextParams.toString();
    const nextUrl = nextQuery
      ? `${window.location.pathname}?${nextQuery}`
      : window.location.pathname;

    window.history.replaceState(null, "", nextUrl);
    window.dispatchEvent(new Event(URL_CHANGE_EVENT));
    setIsMobileFiltersOpen(false);
  }

  function resetCatalogFilters() {
    window.history.replaceState(null, "", listPath);
    window.dispatchEvent(new Event(URL_CHANGE_EVENT));
    setIsMobileFiltersOpen(false);
  }

  function renderFilterPanel() {
    return (
      <>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{m["events.filterHeading"]}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              {fillMessage(m["events.filterIntro"], { today: todayLabel })}
            </p>
          </div>
          <div className="text-sm text-gray-500">
            {selectedDistrict === ALL_DISTRICTS
              ? formatMessage(m["events.filterTotal"], { count: baseEvents.length })
              : formatMessage(m["events.filterDistrictCount"], { district: districtLabel(selectedDistrict), count: filteredEvents.length })}
          </div>
        </div>

        {viewLabels[selectedView] ? (
          <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50 px-4 py-4 text-sm leading-relaxed text-sky-800">
            {fillMessage(m["events.currentView"], { view: <strong key="view">{viewLabels[selectedView]}</strong> })}
            <Link
              href={listPath}
              onClick={(event) => {
                event.preventDefault();
                resetCatalogFilters();
              }}
              className="ml-2 font-semibold underline underline-offset-4"
            >
              {m["events.backToAll"]}
            </Link>
          </div>
        ) : null}

        <div className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{m["events.regionLabel"]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <DistrictChip
              district={ALL_DISTRICTS}
              label={districtLabel(ALL_DISTRICTS)}
              count={baseEvents.length}
              isActive={selectedDistrict === ALL_DISTRICTS}
              onClick={selectDistrict}
            />
            {districts.map((district) => (
              <DistrictChip
                key={district}
                district={district}
                label={districtLabel(district)}
                count={districtCounts[district]}
                isActive={selectedDistrict === district}
                onClick={selectDistrict}
              />
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
          {m["events.filterNote"]}
        </div>
      </>
    );
  }

  if (baseEvents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-sky-200 bg-white p-10 text-center">
        <p className="text-lg font-semibold text-gray-900">{m["events.noMatchTitle"]}</p>
        <p className="mt-2 text-sm text-gray-600">
          {fillMessage(m["events.noMatchBody"], { today: todayLabel })}
        </p>
        <div className="mt-4">
          <Link
            href={listPath}
            className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100"
          >
            {m["events.seeAllEvents"]}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          aria-expanded={isMobileFiltersOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 text-left shadow-[0_8px_24px_rgba(15,23,42,0.04)]"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">{m["events.mobileFilter"]}</p>
            <p className="mt-1 text-xs text-slate-500">{mobileFilterSummary}</p>
          </div>
          <span className="text-sm font-semibold text-sky-700">
            {isMobileFiltersOpen ? m["events.close"] : m["events.open"]}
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
            {fillMessage(m["events.listCount"], { district: selectedDistrictName, count: filteredEvents.length })}
          </p>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-sky-200 bg-white p-10 text-center">
            <p className="text-lg font-semibold text-gray-900">{m["events.noDistrictTitle"]}</p>
            <p className="mt-2 text-sm text-gray-600">{m["events.noDistrictBody"]}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {visibleEventsToRender.map((event, index) => (
                <article
                  key={event.id}
                  className={`${index >= 4 ? "deferred-card " : ""}overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(64,48,31,0.08)]`}
                >
                  <Link href={event.href ?? `/events/${event.id}`} aria-label={formatMessage(m["events.posterLabel"], { title: event.title })} className="block p-3 pb-0"><EventPoster imageUrl={event.imageUrl} title={event.title} alt={formatMessage(m["events.posterAlt"], { title: event.title })} /></Link>
                  <div className="p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                        {event.category}
                      </span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {event.districtLabel ?? event.district}
                      </span>
                    </div>

                    <h3 className="mt-4 line-clamp-2 text-xl font-bold leading-snug text-slate-900">
                      {event.title}
                    </h3>

                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {event.summary}
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-700">
                      <li className="flex items-start gap-2">
                        <LineIcon name="calendar" className="mt-0.5 h-4 w-4 text-sky-600" />
                        <span><span className="sr-only">{`${m["events.srSchedule"]} `}</span>{event.periodText ?? formatEventPeriod(event)}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <LineIcon name="pin" className="mt-0.5 h-4 w-4 text-sky-600" />
                        <span><span className="sr-only">{`${m["events.srVenue"]} `}</span>{event.venue}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <LineIcon name="ticket" className="mt-0.5 h-4 w-4 text-sky-600" />
                        <span><span className="sr-only">{`${m["events.srFee"]} `}</span>{event.isFree ? m["events.free"] : event.fee}</span>
                      </li>
                    </ul>

                    <Link
                      href={event.href ?? `/events/${event.id}`}
                      className="mt-6 inline-flex items-center text-sm font-semibold text-sky-700 transition-colors hover:text-sky-800"
                    >
                      {m["events.readMore"]}
                      <svg aria-hidden="true" className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {hasMoreEvents ? (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setPagination({
                      filterKey,
                      visibleCount: visibleCount + 24,
                    })
                  }
                  className="inline-flex items-center rounded-full border border-sky-200 bg-white px-6 py-3 text-sm font-semibold text-sky-700 shadow-sm transition-colors hover:bg-sky-50"
                >
                  {m["events.showMore"]}
                  <span className="ml-2 text-slate-400">
                    {visibleEventsToRender.length}/{filteredEvents.length}
                  </span>
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function DistrictChip({
  district,
  label,
  count,
  isActive,
  onClick,
}: {
  district: string;
  label: string;
  count: number;
  isActive: boolean;
  onClick: (district: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(district)}
      aria-pressed={isActive}
      className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
        isActive
          ? "border-slate-950 bg-slate-950 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
      }`}
    >
      {label} {count}
    </button>
  );
}
