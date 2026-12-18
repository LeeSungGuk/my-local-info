import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { notFound } from "next/navigation";
import SeasonHubLinks, { SeasonHubStatusChip } from "@/components/seasons/SeasonHubLinks";
import { getDistrictBySlug } from "@/lib/districts";
import { filterVisibleEvents, getTodayInSeoul } from "@/lib/event-visibility";
import { buildBreadcrumbList, serializeJsonLd } from "@/lib/json-ld";
import {
  formatHubPeriod,
  getSeasonHubBySlug,
  getSeasonHubCopy,
  getSeasonHubPath,
  getSeasonHubStatus,
  SEASON_HUBS,
  type HubComparison,
  type HubComparisonTable,
  type HubLink,
  type OfficialSource,
  type SeasonHub,
  type SpotCopy,
} from "@/lib/season-hubs";
import { getEventsIndex } from "@/lib/seoul-events";
import { absolutePageUrl } from "@/lib/site-config";
import { formatLocaleDateWithWeekday } from "@/lib/i18n-dates";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, localizeItems, type LocaleView } from "@/lib/i18n-view";

function hubFromPath(koreanPath: string) {
  return getSeasonHubBySlug(koreanPath.split("/").filter(Boolean).at(-1) ?? "");
}

// 시즌 허브 페이지(/seasons/{허브}/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 상태(진행 전·중·후)에 따른 안내 문장은 모두 번역 원문에 있어 빌드한 날의 상태 문장을 그 언어로 보여 준다.
export function buildSeasonHubMetadata(localeCode: string, koreanPath: string): Metadata {
  const hub = hubFromPath(koreanPath);

  if (!hub) {
    return {};
  }

  const { ts } = getLocaleView(localeCode);
  const { description } = getSeasonHubCopy(hub, getSeasonHubStatus(hub, getTodayInSeoul()));
  return buildLocalizedPageMetadata(localeCode, koreanPath, { title: ts(hub.title), description: ts(description) });
}

export default async function SeasonHubView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const hub = hubFromPath(koreanPath);

  if (!hub) {
    notFound();
  }

  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  const today = getTodayInSeoul();
  const status = getSeasonHubStatus(hub, today);
  const copy = getSeasonHubCopy(hub, status);
  const district = getDistrictBySlug(hub.districtSlug);
  // 끝난 행사 상세는 404가 되므로, 이 빌드에 상세 페이지가 있는 행사만 링크한다. 외국어판은 제목이 번역된 행사만 링크한다.
  const visibleEvents = new Map(
    localizeItems(localeCode, filterVisibleEvents((await getEventsIndex()).items, today), ["title"]).map((event) => [
      event.id,
      event,
    ]),
  );
  const mainEvent = hub.eventId === undefined ? undefined : visibleEvents.get(hub.eventId);
  const relatedEvents = hub.relatedEventIds.flatMap((id) => visibleEvents.get(id) ?? []);
  const otherHubs = SEASON_HUBS.filter((other) => other.slug !== hub.slug);

  return (
    <div className="site-page min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(getStructuredData(L, hub, ts(copy.description))) }}
      />

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href={L.href("/events")}
          className="inline-flex min-h-11 items-center text-sm font-bold text-slate-500 transition-colors hover:text-sky-700"
        >
          <span aria-hidden="true" className="mr-1">
            ←
          </span>
          {t("season.backLink")}
        </Link>

        <section className="mt-6 rounded-3xl border border-amber-100 bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <SeasonHubStatusChip status={status} localeCode={localeCode} />
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
              {t("season.badge")}
            </span>
          </div>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-4xl">
            {ts(hub.heading)}
          </h1>
          <p
            className={`mt-5 rounded-2xl px-4 py-3 text-sm font-semibold leading-6 ${
              status === "ended" ? "bg-slate-100 text-slate-700" : "bg-emerald-50 text-emerald-800"
            }`}
          >
            {ts(copy.notice)}
          </p>
          <div className="mt-6 space-y-5">
            {copy.intro.map((paragraph) => (
              <div key={paragraph.text}>
                <p className="text-base leading-8 text-slate-700">{ts(paragraph.text)}</p>
                <SourceLinks L={L} sources={paragraph.sources} />
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl font-extrabold text-slate-950">
            {status === "ended" ? t("season.factsHeadingEnded") : t("season.factsHeading")}
          </h2>
          <dl className="mt-5 divide-y divide-slate-100">
            {hub.period.confirmed ? (
              <FactRow L={L} label={t("season.periodLabel")} text={ts(formatHubPeriod(hub.period))} sources={hub.period.sources} />
            ) : (
              <PlannedPeriodRow L={L} label={t("season.periodLabel")} period={hub.period} />
            )}
            {hub.previousPeriod ? (
              <FactRow
                L={L}
                label={ts(hub.previousPeriod.label)}
                text={ts(formatHubPeriod(hub.previousPeriod))}
                sources={hub.previousPeriod.sources}
              />
            ) : null}
            {hub.facts.map((fact) => (
              <FactRow key={fact.label} L={L} label={ts(fact.label)} text={ts(fact.text)} sources={fact.sources} />
            ))}
          </dl>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            {fillMessage(t(status === "ended" ? "season.checkedEnded" : "season.checkedActive"), {
              date: formatLocaleDateWithWeekday(localeCode, hub.checkedAt),
            })}
          </p>
        </section>

        {hub.comparison ? <ComparisonSections L={L} comparison={hub.comparison} /> : null}

        {hub.spots ? (
          <section className="mt-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="text-2xl font-extrabold text-slate-950">{ts(hub.spots.heading)}</h2>
            <ul className="mt-5 divide-y divide-slate-100">
              {copy.spots.map((spot) => (
                <SpotItem key={spot.name} L={L} spot={spot} />
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl font-extrabold text-slate-950">{t("season.officialLinksHeading")}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {hub.officialLinks.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" className="button-secondary">
                {ts(link.label)}
                <span className="sr-only">{t("season.newWindow")}</span>
                <span aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
          <LinkAnnouncements L={L} links={hub.officialLinks} />
        </section>

        <section className="mt-8 rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl font-extrabold text-slate-950">{t("season.continueHeading")}</h2>
          <ul className="mt-4 space-y-3">
            {mainEvent ? (
              <HubLinkItem href={L.href(`/events/${mainEvent.id}`)} label={mainEvent.title} note={t("season.eventDetailNote")} />
            ) : null}
            {relatedEvents.map((event) => (
              <HubLinkItem
                key={event.id}
                href={L.href(`/events/${event.id}`)}
                label={event.title}
                note={t("season.relatedEventNote")}
              />
            ))}
            {district ? (
              <HubLinkItem
                href={L.href(`/districts/${district.slug}`)}
                label={formatMessage(t("season.districtLinkLabel"), { district: ts(district.name) })}
                note={t("season.districtPageNote")}
              />
            ) : null}
          </ul>
        </section>

        <SeasonHubLinks
          className="mt-8"
          hubs={otherHubs}
          today={today}
          heading={t("season.otherHubsHeading")}
          localeCode={localeCode}
        />
      </div>
    </div>
  );
}

function SourceLinks({ L, sources }: { L: LocaleView; sources: OfficialSource[] }) {
  return (
    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-slate-500">
      <span>{L.t("season.sourcesLabel")}</span>
      {sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-sky-700"
        >
          {L.ts(source.label)}
          <span className="sr-only">{L.t("season.newWindow")}</span>
        </a>
      ))}
    </p>
  );
}

function LinkAnnouncements({ L, links }: { L: LocaleView; links: HubLink[] }) {
  const byVia = new Map<string, { via: OfficialSource; labels: string[] }>();
  for (const { label, via } of links) {
    if (via) {
      const group = byVia.get(via.url) ?? { via, labels: [] };
      group.labels.push(L.ts(label));
      byVia.set(via.url, group);
    }
  }

  return [...byVia.values()].map(({ via, labels }) => (
    <p key={via.url} className="mt-4 text-xs leading-5 text-slate-500">
      {fillMessage(L.t("season.viaNotice"), {
        labels: labels.join("·"),
        via: (
          <a
            key="via"
            href={via.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-sky-700"
          >
            {L.ts(via.label)}
            <span className="sr-only">{L.t("season.newWindow")}</span>
          </a>
        ),
      })}
    </p>
  ));
}

function FactRow({ L, label, text, sources }: { L: LocaleView; label: string; text: string; sources: OfficialSource[] }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[7rem_1fr] sm:gap-4">
      <dt className="text-sm font-bold text-slate-500">{label}</dt>
      <dd className="min-w-0">
        <p className="text-base font-semibold leading-7 text-slate-900">{text}</p>
        <SourceLinks L={L} sources={sources} />
      </dd>
    </div>
  );
}

// 확정 전 예정 기간: 기간 바로 옆에 메모("예정, …"), 출처 아래에 예정 기간이 바뀔 수 있는 까닭 한 문장
function PlannedPeriodRow({
  L,
  label,
  period,
}: {
  L: LocaleView;
  label: string;
  period: Extract<SeasonHub["period"], { confirmed: false }>;
}) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[7rem_1fr] sm:gap-4">
      <dt className="text-sm font-bold text-slate-500">{label}</dt>
      <dd className="min-w-0">
        <p className="text-base font-semibold leading-7 text-slate-900">
          {L.ts(formatHubPeriod(period))}{" "}
          <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 align-middle text-xs font-bold leading-5 text-amber-800">
            {L.ts(period.memo)}
          </span>
        </p>
        <SourceLinks L={L} sources={period.sources} />
        {period.remark ? (
          <>
            <p className="mt-3 text-sm leading-6 text-slate-700">{L.ts(period.remark.text)}</p>
            <SourceLinks L={L} sources={period.remark.sources} />
          </>
        ) : null}
      </dd>
    </div>
  );
}

// 올해와 지난해 값을 한 줄에 두 칸으로 견준다. 좁은 화면에서는 두 칸이 위아래로 쌓이고 칸마다 열 이름을 보인다.
function ComparisonSections({ L, comparison }: { L: LocaleView; comparison: HubComparison }) {
  const current = L.ts(comparison.currentLabel);
  const previous = L.ts(comparison.previousLabel);

  return comparison.tables.map((table) => (
    <ComparisonSection key={table.heading} L={L} current={current} previous={previous} table={table} />
  ));
}

function ComparisonSection({
  L,
  current,
  previous,
  table,
}: {
  L: LocaleView;
  current: string;
  previous: string;
  table: HubComparisonTable;
}) {
  return (
    <section className="mt-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
      <h2 className="text-2xl font-extrabold text-slate-950">{L.ts(table.heading)}</h2>
      <div aria-hidden="true" className="mt-5 hidden gap-4 border-b border-slate-100 pb-2 sm:grid sm:grid-cols-[7rem_1fr]">
        <span />
        <span className="grid grid-cols-2 gap-4 text-xs font-bold">
          <span className="text-sky-700">{current}</span>
          <span className="text-slate-500">{previous}</span>
        </span>
      </div>
      <dl className="mt-5 divide-y divide-slate-100 sm:mt-0">
        {table.rows.map((row) => (
          <div key={row.label} className="grid gap-2 py-4 sm:grid-cols-[7rem_1fr] sm:gap-4">
            <dt className="text-sm font-bold text-slate-500">{L.ts(row.label)}</dt>
            <dd className="min-w-0">
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <p className="min-w-0">
                  <span className="block text-xs font-bold text-sky-700 sm:sr-only">{current}</span>
                  <span className="block text-base font-semibold leading-7 text-slate-900">{L.ts(row.current)}</span>
                </p>
                <p className="min-w-0">
                  <span className="block text-xs font-bold text-slate-500 sm:sr-only">{previous}</span>
                  <span className="block text-base leading-7 text-slate-700">{L.ts(row.previous)}</span>
                </p>
              </div>
              <SourceLinks L={L} sources={row.sources} />
            </dd>
          </div>
        ))}
      </dl>
      {table.footnote ? (
        <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-3">
          <p className="text-sm leading-6 text-slate-700">{L.ts(table.footnote.text)}</p>
          <SourceLinks L={L} sources={table.footnote.sources} />
        </div>
      ) : null}
    </section>
  );
}

function SpotItem({ L, spot }: { L: LocaleView; spot: SpotCopy }) {
  const district = getDistrictBySlug(spot.districtSlug);

  return (
    <li className="py-4">
      <h3 className="text-lg font-bold leading-7 text-slate-950">{L.ts(spot.name)}</h3>
      <p className="mt-1 text-base leading-7 text-slate-700">{L.ts(spot.text)}</p>
      <SourceLinks L={L} sources={spot.sources} />
      {district ? (
        <Link
          href={L.href(`/districts/${district.slug}`)}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-sky-700 hover:text-sky-900"
        >
          {fillMessage(L.t("season.spotDistrictLink"), { district: L.ts(district.name) })}
        </Link>
      ) : null}
    </li>
  );
}

function HubLinkItem({ href, label, note }: { href: string; label: string; note: string }) {
  return (
    <li>
      <Link
        href={href}
        className="block rounded-2xl border border-sky-100 bg-sky-50/40 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50"
      >
        <span className="text-xs font-bold text-sky-700">{note}</span>
        <span className="mt-1 block font-bold leading-6 text-slate-950">{label}</span>
      </Link>
    </li>
  );
}

// 외국어판은 그 언어의 주소와 inLanguage를 쓴다. 이동 경로의 홈·행사처럼 아직 외국어판이 없는 페이지는 한국어 주소다.
function getStructuredData(L: LocaleView, hub: SeasonHub, description: string) {
  const path = L.href(getSeasonHubPath(hub));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: L.ts(hub.title),
        url: absolutePageUrl(path),
        description,
        ...(L.isKorean ? {} : { inLanguage: L.langTag }),
      },
      buildBreadcrumbList([
        { name: L.t("nav.home"), path: L.href("/") },
        { name: L.t("season.breadcrumbEvents"), path: L.href("/events") },
        { name: L.ts(hub.name), path },
      ]),
    ],
  };
}
