import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import AdBanner from "@/components/AdBanner";
import HomeSituationSection from "@/components/HomeSituationSection";
import HomeRecommendedPostsSection from "@/components/HomeRecommendedPostsSection";
import HomeEventsSection, { type HomeEvent } from "@/components/HomeEventsSection";
import HomeBenefitsSection, { type HomeBenefitCard } from "@/components/HomeBenefitsSection";
import HomeSeoulSummary from "@/components/HomeSeoulSummary";
import HomeHero from "@/components/HomeHero";
import HomeDistrictMapSection, { type DistrictMapLocale } from "@/components/HomeDistrictMapSection";
import { getAllPosts } from "@/lib/posts";
import { SEOUL_DISTRICTS } from "@/lib/districts";
import {
  buildDistrictMapEntries,
  getDistrictLinks,
  hyphenateRomanizedName,
  isSeoulWideBenefit,
  shortDistrictName,
  type DistrictMapEntry,
  type DistrictMapEvent,
} from "@/lib/district-map";
import { getFoodDistrictOverviews } from "@/lib/food";
import { getAllSituations } from "@/lib/situations";
import { getBenefitsIndex, getAllBenefits, type PublicBenefitSummary } from "@/lib/public-benefits";
import { getAllEvents, getEventsIndex, type SeoulEventSummary } from "@/lib/seoul-events";
import { getHomeSummaryMetrics, isIndoorEvent } from "@/lib/home-summary";
import { formatBenefitDeadline, getBenefitHighlight, pickFeaturedBenefits } from "@/lib/benefit-utils";
import { isMeaningfulFactValue } from "@/lib/detail-facts";
import { filterVisibleEvents, getTodayInSeoul, sortEventsForListing } from "@/lib/event-visibility";
import { buildEventJsonLd } from "@/lib/event-json-ld";
import { formatLocaleDateWithWeekday, formatLocaleKstDateTime } from "@/lib/i18n-dates";
import { fillMessage } from "@/lib/i18n-format";
import { withLanguageAlternates } from "@/lib/i18n-pages";
import {
  getLocaleView,
  localizeBenefitList,
  localizeEventListItem,
  localizePostCards,
  pickMessages,
  type LocaleView,
} from "@/lib/i18n-view";
import { serializeJsonLd } from "@/lib/json-ld";
import { HOME_EVENTS_KEYS, HOME_MAP_KEYS } from "@/lib/messages/home";
import { absolutePageUrl } from "@/lib/site-config";
import { WEEKEND_PATH, WEEKEND_TITLE } from "@/lib/weekend";

const homeAdSlot = process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME?.trim() ?? "";

export const HOME_PATH = "/";
const HOME_EVENT_COUNT = 6;
const HOME_BENEFIT_COUNT = 4;
const HOME_POST_COUNT = 3;
// 홈 추천 글 카드가 보여 주는 칸(분류·카드 제목·요약)
const HOME_POST_CARD_FIELDS = ["cardTitle", "summary", "category"] as const;

// 제목·설명·공유 정보는 레이아웃의 홈 값이다. 외국어판이 있으면 hreflang을 더한다.
export function buildHomeMetadata(): Metadata {
  return withLanguageAlternates({}, HOME_PATH);
}

function koreanBenefitCard(benefit: PublicBenefitSummary): HomeBenefitCard {
  return {
    id: benefit.id,
    title: benefit.title,
    field: benefit.field,
    district: benefit.district,
    provider: benefit.provider,
    highlight: getBenefitHighlight(benefit),
    deadline: formatBenefitDeadline(benefit),
    receptionAgency: isMeaningfulFactValue(benefit.receptionAgency) ? benefit.receptionAgency : "",
    href: "/benefits/" + benefit.id,
  };
}

// 외국어판 혜택: 번역된 혜택에서 한국어판과 같은 기준(한국어 값)으로 고른다.
function localizeHomeBenefits(L: LocaleView, benefits: PublicBenefitSummary[]): { benefit: PublicBenefitSummary; card: HomeBenefitCard }[] {
  const cards = new Map(localizeBenefitList(L, benefits).map((card) => [card.id, card]));
  return pickFeaturedBenefits(
    benefits.filter((benefit) => cards.has(benefit.id)),
    HOME_BENEFIT_COUNT,
  ).flatMap((benefit) => {
    const card = cards.get(benefit.id);
    if (!card) return [];
    return [
      {
        benefit,
        card: {
          id: card.id,
          title: card.title,
          field: card.fieldLabel,
          district: card.districtLabel,
          provider: card.provider,
          highlight: card.highlight,
          deadline: card.deadlineLabel,
          receptionAgency: card.receptionAgency,
          href: L.href(`/benefits/${card.id}`),
        },
      },
    ];
  });
}

// 외국어판 행사 카드. 한국어 순서로 정렬한 볼 수 있는 행사에서 번역된 것만, 카드가 쓰는 칸만 넘긴다.
function localizeHomeEvents(L: LocaleView, sortedEvents: SeoulEventSummary[]): HomeEvent[] {
  const noSchedule = L.t("card.eventNoSchedule");
  return sortedEvents.flatMap((event) => {
    const localized = localizeEventListItem(L.localeCode, event, {
      href: L.href(`/events/${event.id}`),
      isIndoor: isIndoorEvent(event),
      noSchedule,
    });
    if (!localized) return [];
    const { id, title, category, district, venue, startDate, endDate, fee, isFree, summary, imageUrl } = localized;
    const { href, districtLabel, periodText } = localized;
    return [{ id, title, category, district, venue, startDate, endDate, fee, isFree, summary, imageUrl, href, districtLabel, periodText }];
  });
}

// 외국어판 구 지도: 구마다 이 언어의 이름과 주소, 번역된 행사(지금·곧 볼 수 있는 행사)
function localizeDistrictMap(L: LocaleView, entries: DistrictMapEntry[], events: HomeEvent[]): DistrictMapLocale {
  const districts: DistrictMapLocale["districts"] = {};
  for (const entry of entries) {
    // 행사 링크는 볼 수 있는 행사가 있을 때만 쓰므로 있다고 보고 만든다(HomeDistrictMapSection).
    const links = getDistrictLinks(entry, 1);
    districts[entry.name] = {
      name: L.ts(entry.name),
      shortName: hyphenateRomanizedName(L.ts(shortDistrictName(entry.name))),
      links: {
        page: L.href(links.page),
        events: L.href(links.events ?? `/events`),
        benefits: L.href(links.benefits),
        food: links.food.isExternal ? links.food : { ...links.food, href: L.href(links.food.href) },
      },
    };
  }
  return {
    text: pickMessages(L.t, HOME_MAP_KEYS),
    districts,
    featuredEvents: events.map(({ id, title, district, venue, startDate, endDate, isFree, href }) => ({
      id,
      title,
      district,
      venue,
      startDate,
      endDate,
      isFree,
      href: href ?? L.href(`/events/${id}`),
    })),
  };
}

// 외국어판 JSON-LD. 날짜·가격·주소는 한국어판에서 읽은 값 그대로 두고 이름·설명·주소(url)를 그 언어로 바꾼다.
// 행사 주최는 카드 번역에 없으므로 넣지 않는다.
function localizeEventLd(L: LocaleView, event: SeoulEventSummary, localized: HomeEvent) {
  const structuredData = buildEventJsonLd({ ...event, organizer: "" });
  if (!structuredData) return [];
  const koreanUrl = structuredData.url;
  const url = absolutePageUrl(L.href(`/events/${event.id}`));
  const offers = "offers" in structuredData ? structuredData.offers : undefined;
  return [
    {
      ...structuredData,
      name: localized.title,
      location: { ...structuredData.location, name: localized.venue.trim() },
      url,
      description: localized.summary,
      ...(offers ? { offers: { ...offers, url: offers.url === koreanUrl ? url : offers.url } } : {}),
      inLanguage: L.langTag,
    },
  ];
}

// 홈(/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판의 행사·혜택·글 카드는 번역된 항목만 보여 주고, 오늘의 서울 요약과 구 지도의 수는 데이터 전체 수다.
export default async function HomeView({ localeCode }: { localeCode: string }) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const [allEvents, allBenefits, eventsIndex, benefitsIndex, allPosts, foodOverviews] = await Promise.all([
    getAllEvents(),
    getAllBenefits(),
    getEventsIndex(),
    getBenefitsIndex(),
    Promise.resolve(getAllPosts()),
    getFoodDistrictOverviews(),
  ]);
  const districtMapEntries = buildDistrictMapEntries({
    districts: SEOUL_DISTRICTS,
    benefits: allBenefits,
    foodOverviews,
  });
  const today = getTodayInSeoul();
  const sortedEvents = sortEventsForListing(filterVisibleEvents(allEvents, today), today);
  const localizedEvents = L.isKorean ? null : localizeHomeEvents(L, sortedEvents);
  // 구 지도의 행사 수는 전체 행사로 센다. 외국어판은 수를 세는 칸만 넘긴다.
  const districtMapEvents: DistrictMapEvent[] = (L.isKorean ? allEvents : sortedEvents).map(
    ({ id, title, district, venue, startDate, endDate, isFree }) =>
      L.isKorean
        ? { id, title, district, venue, startDate, endDate, isFree }
        : { id, title: "", district, venue: "", startDate, endDate, isFree },
  );
  const localizedBenefits = L.isKorean ? null : localizeHomeBenefits(L, allBenefits);
  const featuredBenefits = localizedBenefits
    ? localizedBenefits.map(({ benefit }) => benefit)
    : pickFeaturedBenefits(allBenefits, HOME_BENEFIT_COUNT);
  const benefitCards = localizedBenefits ? localizedBenefits.map(({ card }) => card) : featuredBenefits.map(koreanBenefitCard);
  const summary = getHomeSummaryMetrics(allEvents, allBenefits);
  const situations = getAllSituations();
  const recommendedPosts = (L.isKorean ? localizePostCards(localeCode, allPosts.slice(0, HOME_POST_COUNT)) : localizePostCards(localeCode, allPosts, HOME_POST_CARD_FIELDS)).slice(0, HOME_POST_COUNT);
  const eventsById = new Map(allEvents.map((event) => [event.id, event]));
  const homeStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      ...(localizedEvents
        ? localizedEvents.slice(0, HOME_EVENT_COUNT).flatMap((event) => {
            const source = eventsById.get(event.id);
            return source ? localizeEventLd(L, source, event) : [];
          })
        : sortedEvents.slice(0, HOME_EVENT_COUNT).flatMap((event) => buildEventJsonLd(event) ?? [])),
      ...featuredBenefits.map((benefit, index) => ({
        "@type": "GovernmentService",
        name: benefitCards[index].title,
        description: localizedBenefits ? benefitCards[index].highlight : benefit.summary,
        url: absolutePageUrl(L.href(`/benefits/${benefit.id}`)),
        provider: {
          "@type": "GovernmentOrganization",
          name: benefitCards[index].provider,
        },
        ...(L.isKorean ? {} : { inLanguage: L.langTag }),
      })),
    ],
  };
  const eventsLink = L.href("/events");
  const benefitsLink = L.href("/benefits");

  return (
    <>
      <HomeHero situations={situations} localeCode={localeCode} />

      <HomeSituationSection situations={situations} localeCode={localeCode} />

      <HomeDistrictMapSection
        entries={districtMapEntries}
        events={districtMapEvents}
        totalBenefitCount={allBenefits.length}
        seoulWideBenefitCount={allBenefits.filter(isSeoulWideBenefit).length}
        {...(localizedEvents ? { locale: localizeDistrictMap(L, districtMapEntries, localizedEvents) } : {})}
      />

      <HomeRecommendedPostsSection posts={recommendedPosts} localeCode={localeCode} />

      <HomeSeoulSummary summary={summary} localeCode={localeCode} />

      <section className="home-section">
        <div className="home-section-top">
          <div>
            <h2 className="section-heading">
              {t("home.eventsHeading")}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-gray-500">
              {t("home.eventsIntro")}
            </p>
            {/* 이번 주말 서울은 한국어판만 있다. */}
            {L.isKorean ? (
              <Link
                href={WEEKEND_PATH}
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-sky-200 bg-white px-4 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-50"
              >
                {WEEKEND_TITLE}<span aria-hidden="true">→</span>
              </Link>
            ) : null}
          </div>
          <Link
            href={eventsLink}
            className="section-link hidden sm:inline-flex"
          >
            {`${t("home.allEvents")} `}<span aria-hidden="true">→</span>
          </Link>
        </div>

        {localizedEvents ? (
          <HomeEventsSection
            events={localizedEvents}
            locale={{ text: pickMessages(t, HOME_EVENTS_KEYS), todayLabel: formatLocaleDateWithWeekday(localeCode, today) }}
          />
        ) : (
          <HomeEventsSection events={allEvents} />
        )}

        <div className="mt-6 sm:hidden">
          <Link
            href={eventsLink}
            className="inline-flex min-h-11 items-center rounded-full border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100"
          >
            {`${t("home.allEvents")} `}<span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6 sm:pb-6">
        <AdBanner slot={homeAdSlot} />
      </section>

      <section className="border-t border-slate-200/70">
        <div className="home-section">
          <div className="home-section-top">
            <div>
              <h2 className="section-heading">
                {t("home.benefitsHeading")}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-gray-500">
                {t("home.benefitsIntro")}
              </p>
            </div>
            <Link
              href={benefitsLink}
              className="section-link hidden sm:inline-flex"
            >
              {`${t("home.allBenefits")} `}<span aria-hidden="true">→</span>
            </Link>
          </div>

          <HomeBenefitsSection benefits={benefitCards} localeCode={localeCode} />

          <div className="mt-6 sm:hidden">
            <Link
              href={benefitsLink}
              className="inline-flex min-h-11 items-center rounded-full border border-cyan-200 bg-cyan-50 px-4 text-sm font-semibold text-cyan-700 transition-colors hover:bg-cyan-100"
            >
              {`${t("home.allBenefits")} `}<span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200/70 py-10">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
          {L.isKorean ? (
            <p className="mb-2 text-sm text-gray-500">
              행사 데이터는 서울 열린데이터광장{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-sky-700">서울시 문화행사 정보</code>,
              혜택 데이터는 공공데이터포털{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-cyan-700">대한민국 공공서비스(혜택) 정보</code>
              를 사용합니다.
            </p>
          ) : (
            <p className="mb-2 text-sm text-gray-500">
              {fillMessage(t("home.dataSources"), {
                events: (
                  <code key="events" className="rounded bg-white px-1.5 py-0.5 text-sky-700">
                    {t("home.eventsDataset")}
                  </code>
                ),
                benefits: (
                  <code key="benefits" className="rounded bg-white px-1.5 py-0.5 text-cyan-700">
                    {t("home.benefitsDataset")}
                  </code>
                ),
              })}
            </p>
          )}
          <div data-change-ignore className="flex flex-wrap items-center justify-center gap-2">
            {L.isKorean ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                행사 수집 시각: {eventsIndex.source.collectedAt || "아직 수집되지 않음"}
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {fillMessage(t("home.eventsCollectedAt"), {
                  time: eventsIndex.source.collectedAt
                    ? formatLocaleKstDateTime(localeCode, eventsIndex.source.collectedAt)
                    : t("home.notCollected"),
                })}
              </div>
            )}
            {L.isKorean ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500" />
                혜택 수집 시각: {benefitsIndex.source.collectedAt || "아직 수집되지 않음"}
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-cyan-500" />
                {fillMessage(t("home.benefitsCollectedAt"), {
                  time: benefitsIndex.source.collectedAt
                    ? formatLocaleKstDateTime(localeCode, benefitsIndex.source.collectedAt)
                    : t("home.notCollected"),
                })}
              </div>
            )}
          </div>
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeStructuredData) }}
      />
    </>
  );
}
