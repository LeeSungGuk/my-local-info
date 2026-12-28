import type { Metadata } from "next";
import EventsCatalog from "@/components/EventsCatalog";
import EventsTodayWeekDigest from "@/components/EventsTodayWeekDigest";
import SeasonHubLinks from "@/components/seasons/SeasonHubLinks";
import { isOpenOnDate } from "@/lib/event-open-days";
import {
  filterVisibleEvents,
  getTodayInSeoul,
  selectTodayAndWeekDigest,
  type TodayAndWeekDigest,
  sortEventsForListing,
} from "@/lib/event-visibility";
import { isIndoorEvent } from "@/lib/home-summary";
import { formatLocaleDateWithWeekday } from "@/lib/i18n-dates";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, localizeEventListItem, pickMessages, type LocaleView } from "@/lib/i18n-view";
import { EVENTS_CATALOG_KEYS } from "@/lib/messages/events";
import { getUnfinishedSeasonHubs } from "@/lib/season-hubs";
import { getAllEvents, type SeoulEventSummary } from "@/lib/seoul-events";
import { WEEKEND_PATH, WEEKEND_TITLE } from "@/lib/weekend";

export const EVENTS_PATH = "/events/";

// 한국어판 문구. 번역 원문 목록에 넣으면 번역이 없는 외국어 목록 페이지가 빠지므로 여기에 둔다.
const KOREAN_META_DESCRIPTION =
  "오늘 서울에서 열리는 전시, 공연, 축제를 매일 새로 모읍니다. 무료 행사나 우리 구 행사만 골라 볼 수 있습니다. 출처는 서울시 문화행사 정보입니다.";
const KOREAN_HEADING = "오늘 서울에서 열리는 행사와 축제";

export function buildEventsMetadata(localeCode: string): Metadata {
  const { t, isKorean } = getLocaleView(localeCode);
  return buildLocalizedPageMetadata(localeCode, EVENTS_PATH, {
    title: t("events.metaTitle"),
    description: isKorean ? KOREAN_META_DESCRIPTION : t("events.metaDescription"),
  });
}

const EVENT_LIST_ANCHOR = "event-list";

// 외국어판 목록 카드에 넘길 행사. 번역된 행사만 남기고, 브라우저 필터가 쓰는 칸만 넘긴다.
function localizeListEvents(L: LocaleView, events: SeoulEventSummary[], today: string) {
  const noSchedule = L.t("card.eventNoSchedule");
  return events.flatMap((event) => {
    const localized = localizeEventListItem(L.localeCode, event, {
      href: L.href(`/events/${event.id}`),
      isIndoor: isIndoorEvent(event),
      noSchedule,
    });
    if (!localized) return [];
    const { id, title, category, district, venue, startDate, endDate, fee, isFree, summary, imageUrl } = localized;
    const { href, districtLabel, isIndoor, periodText } = localized;
    // 운영 시간은 번역되면 요일을 읽을 수 없어 한국어 원문 행사로 정한다.
    const isOpenToday = isOpenOnDate(event, today);
    return [
      { id, title, category, district, venue, startDate, endDate, fee, isFree, summary, imageUrl, href, districtLabel, isIndoor, periodText, isOpenToday },
    ];
  });
}

// 외국어판 오늘·이번 주 묶음. 고르기와 순서는 번역된 행사의 한국어 값으로 정하고(번역된 제목으로 다시 정렬하면 언어마다 순서가 달라진다),
// 행사 수는 데이터 전체 수다.
function localizeDigest<T extends { id: string }>(
  koreanDigest: TodayAndWeekDigest<SeoulEventSummary>,
  visibleEvents: SeoulEventSummary[],
  localizedEvents: T[],
  today: string,
): TodayAndWeekDigest<T> {
  const localizedById = new Map(localizedEvents.map((event) => [event.id, event]));
  const { highlights } = selectTodayAndWeekDigest(
    visibleEvents.filter((event) => localizedById.has(event.id)),
    today,
  );
  return {
    ...koreanDigest,
    highlights: highlights.flatMap(({ event, group }) => {
      const localized = localizedById.get(event.id);
      return localized ? [{ event: localized, group }] : [];
    }),
  };
}

// 행사 목록(/events/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 번역된 행사만 보여 주고, 오늘·이번 주 행사 수는 데이터 전체 수다.
export default async function EventsView({ localeCode }: { localeCode: string }) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const today = getTodayInSeoul();
  const visibleEvents = filterVisibleEvents(await getAllEvents(), today);
  const events = sortEventsForListing(visibleEvents, today);
  const koreanDigest = selectTodayAndWeekDigest(visibleEvents, today);
  const localizedEvents = L.isKorean ? null : localizeListEvents(L, events, today);
  const digest = localizedEvents ? localizeDigest(koreanDigest, visibleEvents, localizedEvents, today) : koreanDigest;
  const listHref = L.href("/events");

  return (
    <div className="site-page min-h-screen">
      <section className="page-intro page-intro--compact">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
            {t("events.eyebrow")}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
            {L.isKorean ? (
              KOREAN_HEADING
            ) : (
              <>
                {t("events.headingLine1")}
                <br />
                {t("events.headingLine2")}
              </>
            )}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-gray-600 sm:text-lg">
            {t("events.introLine1")}
            <br />
            {t("events.introLine2")}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <QuickLink href={L.href("/events?view=ongoing")} label={t("events.quickOngoing")} />
            {/* 이번 주말 서울은 한국어판만 있다. */}
            {L.isKorean ? <QuickLink href={WEEKEND_PATH} label={WEEKEND_TITLE} /> : null}
            <QuickLink href={L.href("/events?view=free")} label={t("events.quickFree")} />
            <QuickLink href={L.href("/events?view=indoor")} label={t("events.quickIndoor")} />
            <QuickLink href={listHref} label={t("events.quickAll")} />
          </div>
        </div>
      </section>

      <EventsTodayWeekDigest digest={digest} listAnchor={EVENT_LIST_ANCHOR} localeCode={localeCode} />

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <SeasonHubLinks
          className="mb-10"
          hubs={getUnfinishedSeasonHubs(today)}
          today={today}
          heading={t("events.seasonHeading")}
          localeCode={localeCode}
        />
        {(localizedEvents ?? events).length === 0 ? (
          <div id={EVENT_LIST_ANCHOR} className="rounded-3xl border border-dashed border-sky-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-gray-900">{t("events.emptyTitle")}</h2>
            <p className="mt-3 text-gray-600">
              {t("events.emptyBody")}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <QuickLink href={L.href("/benefits")} label={t("events.emptyBenefits")} />
              <QuickLink href={L.href("/blog")} label={t("events.emptyBlog")} />
            </div>
          </div>
        ) : (
          <div id={EVENT_LIST_ANCHOR}>
            {localizedEvents ? (
              <EventsCatalog
                events={localizedEvents}
                today={today}
                locale={{
                  text: pickMessages(t, EVENTS_CATALOG_KEYS),
                  listPath: listHref,
                  todayLabel: formatLocaleDateWithWeekday(localeCode, today),
                }}
              />
            ) : (
              <EventsCatalog
                events={events.map((event) => ({ ...event, isOpenToday: isOpenOnDate(event, today) }))}
                today={today}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function QuickLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      className="inline-flex items-center rounded-full border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-sky-700 shadow-sm transition-colors hover:border-sky-300 hover:bg-sky-50"
    >
      {label}
    </a>
  );
}
