"use client";

import Link from "@/components/SiteLink";
import { useMemo, useState } from "react";
import {
  getDistrictLinks,
  getMetricLegend,
  getMetricStep,
  selectsTileInsteadOfNavigating,
  shortDistrictName,
  summarizeEventsByDistrict,
  type DistrictEventSummary,
  type DistrictLinks,
  type DistrictMapEntry,
  type DistrictMapEvent,
  type DistrictMapMetric,
  type MetricStep,
} from "@/lib/district-map";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import { HOME_MAP_KEYS, pickHomeText, type HomeMapText } from "@/lib/messages/home";
import { useTodayInSeoul } from "@/lib/use-today-in-seoul";

// 외국어판 구 지도. 구는 한국어 값(entries·events의 district)으로 맞추고, 화면에는 이 언어의 이름과 주소를 쓴다.
export interface DistrictMapLocale {
  text: HomeMapText;
  // 구 이름(한국어 값) → 이 언어의 이름·짧은 이름과 그 구의 페이지·행사·혜택·먹거리 주소
  districts: Record<string, { name: string; shortName: string; links: Omit<DistrictLinks, "events"> & { events: string } }>;
  // 번역된 행사와 그 언어의 상세 주소. 구마다 '지금·곧 볼 수 있는 행사'는 이 행사에서 고른다. 행사 수는 events(전체 행사)로 센다.
  featuredEvents: (DistrictMapEvent & { href: string })[];
}

const KOREAN_TEXT = pickHomeText(HOME_MAP_KEYS);

const METRIC_ORDER: DistrictMapMetric[] = ["benefits", "events", "free"];

// 한국어 글자는 DISTRICT_MAP_METRICS의 이름과 같다(district-map.ts).
const METRIC_LABEL_KEYS = {
  benefits: "home.mapMetricBenefits",
  events: "home.mapMetricEvents",
  free: "home.mapMetricFree",
} as const satisfies Record<DistrictMapMetric, keyof HomeMapText>;

const METRIC_VALUES: Record<
  DistrictMapMetric,
  (entry: DistrictMapEntry, events: DistrictEventSummary | undefined) => number
> = {
  benefits: (entry) => entry.benefitCount,
  events: (_, events) => events?.visibleCount ?? 0,
  free: (_, events) => events?.freeCount ?? 0,
};

const NO_EVENTS: DistrictEventSummary = { visibleCount: 0, ongoingCount: 0, freeCount: 0, featured: [] };

const STEP_CLASSES: Record<MetricStep, string> = {
  0: "bg-slate-100 text-slate-600",
  1: "bg-sky-100 text-slate-800",
  2: "bg-sky-200 text-slate-900",
  3: "bg-sky-300 text-slate-950",
  4: "bg-sky-600 text-white",
};

function formatShortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(month)}.${Number(day)}`;
}

function formatShortPeriod(event: Pick<DistrictMapEvent, "startDate" | "endDate">) {
  const start = event.startDate || event.endDate;
  const end = event.endDate || event.startDate;
  return start === end ? formatShortDate(start) : `${formatShortDate(start)}–${formatShortDate(end)}`;
}

function districtLinks(entry: DistrictMapEntry, visibleEventCount: number, locale: DistrictMapLocale | undefined): DistrictLinks {
  const links = getDistrictLinks(entry, visibleEventCount);
  const localized = locale?.districts[entry.name]?.links;
  return localized ? { ...localized, events: links.events && localized.events } : links;
}

export default function HomeDistrictMapSection({
  entries,
  events,
  totalBenefitCount,
  seoulWideBenefitCount,
  locale,
}: {
  entries: DistrictMapEntry[];
  events: DistrictMapEvent[];
  totalBenefitCount: number;
  seoulWideBenefitCount: number;
  locale?: DistrictMapLocale;
}) {
  const m = locale?.text ?? KOREAN_TEXT;
  const [metric, setMetric] = useState<DistrictMapMetric>("benefits");
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const today = useTodayInSeoul();
  const eventSummaries = useMemo(
    () => (today ? summarizeEventsByDistrict(events, today) : null),
    [events, today],
  );
  // 외국어판은 한국어 순서로 넘긴 번역된 행사에서 고른다(sortEventsForListing byName).
  const featuredSummaries = useMemo(
    () => (today && locale ? summarizeEventsByDistrict(locale.featuredEvents, today, { byName: false }) : null),
    [locale, today],
  );
  const eventHrefs = useMemo(() => new Map(locale?.featuredEvents.map((event) => [event.id, event.href])), [locale]);
  const isWaitingForDate = metric !== "benefits" && !eventSummaries;
  const metricLabel = m[METRIC_LABEL_KEYS[metric]];
  const districtName = (entry: DistrictMapEntry) => locale?.districts[entry.name]?.name ?? entry.name;
  const selectedEntry = entries.find((entry) => entry.name === selectedName) ?? null;
  const selectedEvents =
    selectedEntry && eventSummaries
      ? {
          ...(eventSummaries.get(selectedEntry.name) ?? NO_EVENTS),
          ...(featuredSummaries ? { featured: featuredSummaries.get(selectedEntry.name)?.featured ?? [] } : {}),
        }
      : null;
  const totalVisibleEvents = eventSummaries
    ? [...eventSummaries.values()].reduce((sum, summary) => sum + summary.visibleCount, 0)
    : null;

  return (
    <section className="home-section" aria-labelledby="district-map-title">
      <div className="home-section-top">
        <div>
          <h2 id="district-map-title" className="section-heading">{m["home.mapHeading"]}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {m["home.mapIntro"]}
          </p>
        </div>
        <span className="hidden text-xs text-slate-500 sm:block">
          {`${m["home.mapSeoul"]} `}<span className="ml-2 rounded-full border border-slate-200 px-2 py-1">{m["home.mapDistrictCount"]}</span>
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <div
            className="inline-flex w-fit gap-0.5 rounded-full border border-slate-200 bg-white p-1"
            role="group"
            aria-label={m["home.mapMetricLabel"]}
          >
            {METRIC_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                aria-pressed={metric === key}
                className={`min-h-11 rounded-full px-4 text-[13px] transition-colors ${
                  metric === key ? "bg-slate-950 font-bold text-white" : "font-medium text-slate-500 hover:text-slate-900"
                }`}
              >
                {m[METRIC_LABEL_KEYS[key]]}
              </button>
            ))}
          </div>

          <div className="grid w-full max-w-[520px] grid-cols-5 gap-1.5 sm:gap-2" role="group" aria-label={m["home.mapGridLabel"]}>
            {entries.map((entry) => {
              const value = isWaitingForDate ? null : METRIC_VALUES[metric](entry, eventSummaries?.get(entry.name));
              const step = value === null ? 0 : getMetricStep(metric, value);
              const isSelected = entry.name === selectedName;

              return (
                <Link
                  key={entry.name}
                  href={districtLinks(entry, 0, locale).page}
                  prefetch={false}
                  role="button"
                  onClick={(event) => {
                    if (!selectsTileInsteadOfNavigating(event)) return;
                    event.preventDefault();
                    setSelectedName(entry.name);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== " ") return;
                    event.preventDefault();
                    setSelectedName(entry.name);
                  }}
                  aria-pressed={isSelected}
                  aria-label={formatMessage(m[entry.hasGuide ? "home.mapTileLabelGuide" : "home.mapTileLabel"], {
                    district: districtName(entry),
                    metric: metricLabel,
                    value: value === null ? m["home.mapTileChecking"] : formatMessage(m["home.count"], { count: value }),
                  })}
                  style={{ gridRow: entry.row, gridColumn: entry.col }}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl transition-colors ${
                    STEP_CLASSES[step]
                  } ${isSelected ? "ring-2 ring-slate-950 ring-offset-2 ring-offset-background" : "hover:brightness-95"}`}
                >
                  {locale ? (
                    <span className="max-w-full px-0.5 text-center text-[11px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-sm">
                      {locale.districts[entry.name]?.shortName ?? shortDistrictName(entry.name)}
                    </span>
                  ) : (
                    <span className="text-[13px] font-bold leading-tight sm:text-sm">{shortDistrictName(entry.name)}</span>
                  )}
                  <span className="text-xs font-medium tabular-nums sm:text-sm">{value ?? "·"}</span>
                  {entry.hasGuide ? (
                    <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-cyan-600 ring-2 ring-white/80" />
                  ) : null}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              <span>{fillMessage(m["home.mapLegend"], { metric: metricLabel })}</span>
              <div className="flex gap-0.5">
                {getMetricLegend(metric).map((range, index) => (
                  <span key={range} className="grid gap-1 text-center tabular-nums">
                    <i className={`block h-2.5 w-10 rounded-sm ${STEP_CLASSES[index as MetricStep]}`} />
                    {range}
                  </span>
                ))}
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-cyan-600" />
              {m["home.mapHasGuide"]}
            </span>
          </div>
        </div>

        <aside className="min-w-0 rounded-[22px] border border-slate-200 bg-white p-5 sm:p-6">
          <p className="sr-only" aria-live="polite">
            {selectedEntry ? formatMessage(m["home.mapSelected"], { district: districtName(selectedEntry) }) : ""}
          </p>
          {selectedEntry ? (
            <DistrictPanel
              entry={selectedEntry}
              name={districtName(selectedEntry)}
              links={districtLinks(selectedEntry, selectedEvents?.visibleCount ?? 0, locale)}
              events={selectedEvents}
              seoulWideBenefitCount={seoulWideBenefitCount}
              eventHref={(id) => eventHrefs.get(id) ?? `/events/${id}`}
              m={m}
            />
          ) : (
            <div className="grid gap-5">
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight text-slate-950">{m["home.mapPickTitle"]}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {m["home.mapPickBody"]}
                </p>
              </div>
              <dl className="grid grid-cols-2 divide-x divide-slate-200 border-y border-slate-200">
                <Stat label={m["home.mapSeoulEvents"]} value={totalVisibleEvents} unit={m["home.mapUnit"]} />
                <Stat
                  label={m["home.mapSeoulBenefits"]}
                  value={totalBenefitCount}
                  unit={m["home.mapUnit"]}
                  note={formatMessage(m["home.mapSeoulWideIncluded"], { count: seoulWideBenefitCount })}
                />
              </dl>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function Stat({ label, value, unit, note }: { label: string; value: number | null; unit: string; note?: string }) {
  return (
    <div className="grid content-start gap-0.5 px-3 py-3 first:pl-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950">
        {value === null ? "·" : (
          <>
            {value}
            <small className="ml-0.5 text-[13px] font-medium text-slate-500">{unit}</small>
          </>
        )}
      </dd>
      {note ? <dd className="text-xs text-slate-500">{note}</dd> : null}
    </div>
  );
}

const SECONDARY_LINK_CLASS =
  "flex min-h-11 flex-1 basis-40 items-center justify-between gap-2 whitespace-nowrap rounded-full border border-slate-200 px-4 text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700";

function DistrictPanel({
  entry,
  name,
  links,
  events,
  seoulWideBenefitCount,
  eventHref,
  m,
}: {
  entry: DistrictMapEntry;
  // 이 언어의 구 이름
  name: string;
  links: DistrictLinks;
  /** 오늘 날짜를 아직 모르면 null */
  events: DistrictEventSummary | null;
  seoulWideBenefitCount: number;
  eventHref: (id: string) => string;
  m: HomeMapText;
}) {
  const secondaryLinks = [
    links.events ? { href: links.events, label: formatMessage(m["home.mapEventsLink"], { count: events?.visibleCount ?? 0 }) } : null,
    { href: links.benefits, label: formatMessage(m["home.mapBenefitsLink"], { count: entry.benefitCount }) },
  ].filter((link) => link !== null);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h3 className="text-2xl font-extrabold tracking-tight text-slate-950">{name}</h3>
        {entry.hasGuide ? (
          <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-700">{m["home.mapHasGuide"]}</span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500">{m["home.mapGuidePending"]}</span>
        )}
      </div>

      <dl className="grid grid-cols-3 divide-x divide-slate-200 border-y border-slate-200">
        <Stat
          label={m["home.mapVisibleEvents"]}
          value={events ? events.visibleCount : null}
          unit={m["home.mapUnit"]}
          note={events ? formatMessage(m["home.mapOngoingCount"], { count: events.ongoingCount }) : undefined}
        />
        <Stat label={m["home.mapMetricFree"]} value={events ? events.freeCount : null} unit={m["home.mapUnit"]} />
        <Stat
          label={m["home.mapDistrictBenefits"]}
          value={entry.benefitCount}
          unit={m["home.mapUnit"]}
          note={formatMessage(m["home.mapPlusSeoulWide"], { count: seoulWideBenefitCount })}
        />
      </dl>

      <div>
        <p className="text-sm font-bold text-slate-900">{m["home.mapNowSoon"]}</p>
        {!events ? (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">{m["home.mapLoadingEvents"]}</p>
        ) : events.featured.length > 0 ? (
          <ul className="mt-1">
            {events.featured.map((event) => (
              <li key={event.id} className="border-b border-slate-200 py-3 last:border-b-0">
                <Link href={eventHref(event.id)} className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900 hover:text-sky-700">
                  {event.title}
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  {event.isOngoing ? (
                    <span className="rounded-full bg-cyan-50 px-2 py-0.5 font-bold text-cyan-700">{m["home.mapOngoing"]}</span>
                  ) : null}
                  {event.isFree ? (
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 font-bold text-sky-700">{m["home.free"]}</span>
                  ) : null}
                  <span className="tabular-nums">{formatShortPeriod(event)}</span>
                  <span>{event.venue}</span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            {m["home.mapNoEvents"]}
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Link
          href={links.page}
          className="flex min-h-12 items-center justify-between rounded-full bg-slate-950 px-5 text-sm font-bold text-white transition-colors hover:bg-slate-800"
        >
          {formatMessage(m[entry.hasGuide ? "home.mapGuideLink" : "home.mapDistrictLink"], { district: name })} <span aria-hidden="true">→</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          {secondaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={SECONDARY_LINK_CLASS}
            >
              {link.label} <span aria-hidden="true">→</span>
            </Link>
          ))}
          {links.food.isExternal ? (
            <a
              href={links.food.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={formatMessage(m["home.mapFoodMapAria"], { district: name })}
              className={SECONDARY_LINK_CLASS}
            >
              {`${m["home.mapFoodMap"]} `}<span aria-hidden="true">↗</span>
            </a>
          ) : (
            <Link
              href={links.food.href}
              className={SECONDARY_LINK_CLASS}
            >
              {fillMessage(`${m["home.mapFoodPlaces"]} `, { count: entry.food.placeCount })}<span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
