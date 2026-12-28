import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "@/components/SiteLink";
import SeasonHubLinks from "@/components/seasons/SeasonHubLinks";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { formatMessage } from "@/lib/i18n-format";
import { MESSAGES } from "@/lib/i18n-messages";
import { buildBreadcrumbList, serializeJsonLd } from "@/lib/json-ld";
import { EVENTS_MESSAGES } from "@/lib/messages/events";
import { SEASON_MESSAGES } from "@/lib/messages/seasons";
import { buildPageMetadata } from "@/lib/page-metadata";
import { formatHubDate } from "@/lib/season-hubs";
import { getAllEvents, type SeoulEventSummary } from "@/lib/seoul-events";
import { absolutePageUrl } from "@/lib/site-config";
import {
  buildWeekendGuide,
  formatWeekendEventPeriod,
  formatWeekendHours,
  getOpenDaysLabel,
  getWeekendAnswers,
  getWeekendDescription,
  getWeekendHeading,
  getWeekendIntro,
  WEEKEND_GROUP_LABELS,
  WEEKEND_PATH,
  WEEKEND_TITLE,
  type WeekendAnswer,
  type WeekendGuide,
  type WeekendItem,
} from "@/lib/weekend";

// 이번 주말 서울(/weekend/). 한국어판만 있다: 외국어 경로·hreflang을 만들지 않고 문구를 번역 원문에 넣지 않는다.
// 정적 export라 빌드한 날(한국시간)의 주말을 보인다. 매일 예약 빌드(한국시간 00:17)로 바뀐다.
type Guide = WeekendGuide<SeoulEventSummary>;
type Item = WeekendItem<SeoulEventSummary>;

// 묶음마다 먼저 보이는 행사 수. 이번 주말 행사는 모두 구별 목록에 한 번씩 있으므로 묶음 카드는 앞 몇 개만 그린다(페이지 무게).
const GROUP_PREVIEW_COUNT = 6;

async function loadWeekendGuide(): Promise<Guide> {
  return buildWeekendGuide(await getAllEvents(), getTodayInSeoul());
}

export async function buildWeekendMetadata(): Promise<Metadata> {
  const guide = await loadWeekendGuide();
  return buildPageMetadata({ title: getWeekendHeading(guide), description: getWeekendDescription(guide) });
}

interface EventGroup {
  id: string;
  label: string;
  items: Item[];
}

export default async function WeekendView() {
  const guide = await loadWeekendGuide();
  const heading = getWeekendHeading(guide);
  const groups: EventGroup[] = [
    { id: "weekend-free", label: WEEKEND_GROUP_LABELS.free, items: guide.free },
    { id: "weekend-kids", label: WEEKEND_GROUP_LABELS.kids, items: guide.kids },
    { id: "weekend-indoor", label: WEEKEND_GROUP_LABELS.indoor, items: guide.indoor },
  ].filter(({ items }) => items.length > 0);
  const jumpLinks = [
    ...(guide.hubs.length > 0 ? [{ id: "weekend-season", label: WEEKEND_GROUP_LABELS.season, count: guide.hubs.length }] : []),
    ...groups.map(({ id, label, items }) => ({ id, label, count: items.length })),
    ...(guide.events.length > 0 ? [{ id: "weekend-districts", label: WEEKEND_GROUP_LABELS.districts, count: guide.districts.length }] : []),
    ...(guide.longRunning.length > 0
      ? [{ id: "weekend-long-running", label: WEEKEND_GROUP_LABELS.longRunning, count: guide.longRunning.length }]
      : []),
  ];
  const isEmpty = guide.events.length === 0 && guide.longRunning.length === 0;

  return (
    <div className="site-page min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(getStructuredData(guide, heading)) }}
      />

      <section className="page-intro page-intro--compact">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
            {formatMessage(EVENTS_MESSAGES["events.digestAsOf"], { date: formatHubDate(guide.today) })}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            {WEEKEND_TITLE} <span className="whitespace-nowrap">({guide.range})</span>
          </h1>
          <WeekendIntro text={getWeekendIntro(guide)} answers={getWeekendAnswers(guide)} />

          {jumpLinks.length > 0 ? (
            <nav aria-label="이 페이지의 묶음" className="mt-6 flex flex-wrap gap-2">
              {jumpLinks.map(({ id, label, count }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-sky-200 bg-white px-4 text-sm font-semibold text-sky-700 shadow-sm transition-colors hover:border-sky-300 hover:bg-sky-50"
                >
                  {label}
                  <span className="text-slate-400">{count}</span>
                </a>
              ))}
            </nav>
          ) : null}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6 sm:py-16">
        {guide.hubs.length > 0 ? (
          <div id="weekend-season" className="scroll-mt-24">
            <SeasonHubLinks hubs={guide.hubs} today={guide.today} heading={WEEKEND_GROUP_LABELS.season} />
          </div>
        ) : null}

        {groups.length > 0 ? (
          <div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {groups.map((group) => (
                <EventGroupCard key={group.id} group={group} guide={guide} limit={GROUP_PREVIEW_COUNT} />
              ))}
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {formatMessage("묶음마다 먼저 볼 행사를 {limit}개까지 골랐습니다. 이번 주말 행사 {count}개는 모두 아래 구별 목록에 있습니다.", {
                limit: GROUP_PREVIEW_COUNT,
                count: guide.events.length,
              })}
            </p>
          </div>
        ) : null}

        {guide.districts.length > 0 ? (
          <section id="weekend-districts" aria-labelledby="weekend-districts-heading" className="scroll-mt-24">
            <h2 id="weekend-districts-heading" className="text-xl font-extrabold text-slate-950 sm:text-2xl">
              {WEEKEND_GROUP_LABELS.districts}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {formatMessage("이번 주말 행사 {count}개를 {districts}개 구로 나눴습니다. 구를 누르면 그 구의 행사가 열립니다.", {
                count: guide.events.length,
                districts: guide.districts.length,
              })}
            </p>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {guide.districts.map(({ district, items }) => (
                <details key={district} className="rounded-2xl border border-slate-200 bg-white px-4 shadow-soft">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-bold text-slate-900">
                    <span>{district}</span>
                    <span className="text-sm font-semibold text-slate-500">
                      {items.length}개 <span aria-hidden="true">▾</span>
                    </span>
                  </summary>
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {items.map((item) => (
                      <EventRow key={item.event.id} item={item} guide={guide} />
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {guide.longRunning.length > 0 ? (
          <EventGroupCard
            group={{ id: "weekend-long-running", label: WEEKEND_GROUP_LABELS.longRunning, items: guide.longRunning }}
            guide={guide}
          />
        ) : null}

        {isEmpty ? (
          <div className="rounded-3xl border border-dashed border-sky-200 bg-white p-10 text-center">
            <p className="text-lg font-semibold text-gray-900">{EVENTS_MESSAGES["events.emptyTitle"]}</p>
          </div>
        ) : null}

        <section className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm leading-6 text-slate-600">
          <p>
            서울 열린데이터광장의 서울시 문화행사 정보를 매일 받아 만듭니다. 토·일에 열리는 행사(진행 중인 행사 포함)를 모으고,
            운영 시간 안내에 평일만 적혔거나 그 요일 휴관이 적힌 행사는 뺍니다. 3개월 넘게 이어지는 전시·상설 행사는 행사가 적은
            주에만 아래에 따로 보입니다.
          </p>
          <p className="mt-2">운영 시간과 일정은 바뀔 수 있으니 방문 전에 행사 상세의 공식 페이지를 확인해 주세요.</p>
          <Link
            href="/events"
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-sky-700 transition-colors hover:text-sky-900"
          >
            {EVENTS_MESSAGES["events.seeAllEvents"]} <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </section>
      </div>
    </div>
  );
}

// 페이지 위쪽 소개 문단과 답 줄 자리. 문구는 src/lib/weekend.ts에 있다.
function WeekendIntro({ text, answers }: { text: string; answers: WeekendAnswer[] }) {
  return (
    <>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-gray-600 sm:text-lg">{text}</p>
      {answers.length > 0 ? (
        <ul className="mt-4 max-w-3xl space-y-2 break-words text-base leading-relaxed text-gray-600">
          {answers.map(({ label, entries }) => (
            <li key={label}>
              <strong className="font-bold text-gray-900">{label}</strong>{" "}
              {entries.map(({ name, path, notes }, index) => (
                <Fragment key={path}>
                  {index > 0 ? ", " : null}
                  <Link href={path} className="font-semibold text-sky-700 underline underline-offset-4 hover:text-sky-900">
                    {name}
                  </Link>
                  ({notes.join(", ")})
                </Fragment>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function EventGroupCard({ group, guide, limit }: { group: EventGroup; guide: Guide; limit?: number }) {
  const headingId = `${group.id}-heading`;

  return (
    <section
      id={group.id}
      aria-labelledby={headingId}
      className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-xl font-extrabold text-slate-950">
          {group.label}
        </h2>
        <span className="shrink-0 text-sm font-semibold text-slate-500">{group.items.length}개</span>
      </div>
      <ul className="mt-2 divide-y divide-slate-100">
        {group.items.slice(0, limit).map((item) => (
          <EventRow key={item.event.id} item={item} guide={guide} />
        ))}
      </ul>
    </section>
  );
}

function EventRow({ item, guide }: { item: Item; guide: Guide }) {
  const { event } = item;
  const daysLabel = getOpenDaysLabel(item, guide.target);
  const hours = formatWeekendHours(event);

  return (
    <li>
      <Link href={`/events/${event.id}`} className="flex items-start gap-3 py-3 transition-colors hover:text-sky-800">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 break-words text-sm font-semibold leading-6 text-slate-900 sm:text-base">{event.title}</span>
          <span className="mt-0.5 block truncate text-xs leading-5 text-slate-500">
            {formatWeekendEventPeriod(event, guide.today)} · {event.district} · {event.venue}
          </span>
          {hours ? <span className="block break-words text-xs leading-5 text-slate-500">{hours}</span> : null}
        </span>
        {event.isFree || daysLabel ? (
          <span className="flex shrink-0 flex-col items-end gap-1">
            {event.isFree ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                {EVENTS_MESSAGES["events.free"]}
              </span>
            ) : null}
            {daysLabel ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">{daysLabel}</span>
            ) : null}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

// 시즌 허브·상황 페이지처럼 CollectionPage와 BreadcrumbList를 둔다. 목록은 화면에 보이는 행사 순서다.
function getStructuredData(guide: Guide, heading: string) {
  const items = [...guide.events, ...guide.longRunning];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: heading,
        url: absolutePageUrl(WEEKEND_PATH),
        description: getWeekendDescription(guide),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map(({ event }, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: absolutePageUrl(`/events/${event.id}`),
            name: event.title,
          })),
        },
      },
      buildBreadcrumbList([
        { name: MESSAGES["nav.home"], path: "/" },
        { name: SEASON_MESSAGES["season.breadcrumbEvents"], path: "/events" },
        { name: WEEKEND_TITLE, path: WEEKEND_PATH },
      ]),
    ],
  };
}
