import type { Metadata } from "next";
import EventPoster from "@/components/design/EventPoster";
import DetailFacts, { type DetailFactSource } from "@/components/detail/DetailFacts";
import DistrictChip from "@/components/detail/DistrictChip";
import SeasonHubLinks from "@/components/seasons/SeasonHubLinks";
import Link from "@/components/SiteLink";
import { notFound } from "next/navigation";
import { buildGoogleCalendarUrl } from "@/lib/detail-facts";
import { getEventInterpretationSections } from "@/lib/detail-interpretation";
import { getEventFieldOverrides, type OverridableEventField } from "@/lib/event-overrides";
import { buildEventJsonLd } from "@/lib/event-json-ld";
import { buildKakaoMapSearchUrl } from "@/lib/food";
import { EVENT_TEXT_FIELDS } from "@/lib/i18n-items";
import { formatLocaleEventPeriod, formatLocaleKstDateTime } from "@/lib/i18n-dates";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, localizeFields, type LocaleView } from "@/lib/i18n-view";
import { serializeJsonLd } from "@/lib/json-ld";
import { getEventById, type SeoulEventDetail } from "@/lib/seoul-events";
import { getTodayInSeoul } from "@/lib/event-visibility";
import { getSeasonHubsForEvent } from "@/lib/season-hubs";
import { absolutePageUrl } from "@/lib/site-config";

function eventIdFromPath(koreanPath: string) {
  return koreanPath.split("/").filter(Boolean).at(-1) ?? "";
}

export async function buildEventMetadata(localeCode: string, koreanPath: string): Promise<Metadata> {
  const event = await getEventById(eventIdFromPath(koreanPath));

  if (!event) {
    return {};
  }

  const { t, ts } = getLocaleView(localeCode);
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: ts(event.title),
    description: `${formatLocaleEventPeriod(localeCode, event, t("card.eventNoSchedule"))} · ${ts(event.summary)}`,
  });
}

// 외국어판 JSON-LD. 날짜·가격·주소는 한국어판에서 읽은 값 그대로 두고 이름과 설명, 주소(url)를 그 언어로 바꾼다.
function localizeEventJsonLd(
  L: LocaleView,
  structuredData: NonNullable<ReturnType<typeof buildEventJsonLd>>,
  event: SeoulEventDetail,
  localized: SeoulEventDetail,
) {
  const koreanUrl = structuredData.url;
  const url = absolutePageUrl(L.href(`/events/${event.id}`));
  const organizer = "organizer" in structuredData ? structuredData.organizer : undefined;
  const offers = "offers" in structuredData ? structuredData.offers : undefined;
  return {
    ...structuredData,
    name: localized.title,
    location: { ...structuredData.location, name: localized.venue.trim() },
    url,
    description: localized.description || localized.summary,
    ...(organizer ? { organizer: { ...organizer, name: localized.organizer.trim() } } : {}),
    ...(offers ? { offers: { ...offers, url: offers.url === koreanUrl ? url : offers.url } } : {}),
    inLanguage: L.langTag,
  };
}

// 행사 상세(/events/{id}/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 그 행사의 글이 모두 번역됐을 때만 만든다(i18n-pages.ts). 지도 검색은 한국어 장소 이름으로 한다.
export default async function EventView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const event = await getEventById(eventIdFromPath(koreanPath));
  const L = getLocaleView(localeCode);
  const localized = event && localizeFields(localeCode, event, EVENT_TEXT_FIELDS);

  if (!event || !localized) {
    notFound();
  }

  const { t, ts } = L;
  const externalUrl = event.detailUrl || event.organizerUrl;
  const calendarUrl = buildGoogleCalendarUrl({
    title: localized.title,
    startDate: event.startDate,
    endDate: event.endDate,
    location: event.venue,
  });
  const interpretationSections = getEventInterpretationSections(
    {
      title: event.title,
      category: event.category,
      district: event.district,
      venue: event.venue,
      startDate: event.startDate,
      endDate: event.endDate,
      timeText: event.timeText,
      target: event.target,
      isFree: event.isFree,
      fee: event.fee,
      detailUrl: event.detailUrl,
      organizerUrl: event.organizerUrl,
    },
    L.isKorean ? undefined : { m: t, ts },
  );
  const koreanStructuredData = buildEventJsonLd(event);
  const eventStructuredData =
    koreanStructuredData && !L.isKorean
      ? localizeEventJsonLd(L, koreanStructuredData, event, localized)
      : koreanStructuredData;
  const overrides = getEventFieldOverrides(event.id);
  const officialSourceFor = (field: OverridableEventField): DetailFactSource | undefined => {
    const override = overrides.find((item) => item.field === field);
    return override && { ...override.source, label: ts(override.source.label), checkedAt: override.checkedAt };
  };
  const sourceText = L.isKorean
    ? undefined
    : { sourceNote: t("event.factSourceNote"), newWindow: t("event.newWindow") };
  const period = formatLocaleEventPeriod(localeCode, event, t("card.eventNoSchedule"));

  return (
    <div className="site-page min-h-screen">
      {eventStructuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd({ "@context": "https://schema.org", ...eventStructuredData }),
          }}
        />
      ) : null}
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href={L.href("/events")}
          className="inline-flex items-center gap-1 text-sm font-medium text-gray-500 transition-colors hover:text-sky-700"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          {t("event.backToList")}
        </Link>

        <article className="detail-article mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">

          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
                {localized.category}
              </span>
              <DistrictChip name={event.district} localeCode={localeCode} />
              <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-600">
                {event.isFree ? t("event.free") : t("event.paid")}
              </span>
            </div>

            <h1 className="mt-5 text-3xl sm:text-4xl font-extrabold leading-tight text-gray-900">
              {localized.title}
            </h1>

            <p className="mt-4 text-base leading-relaxed text-gray-600">
              {localized.summary}
            </p>

            <DetailFacts
              variant="key"
              className="mt-8"
              facts={[
                { label: t("event.factSchedule"), value: period },
                { label: t("event.factVenue"), value: localized.venue },
                { label: t("event.factFee"), value: event.isFree ? t("event.free") : localized.fee },
              ]}
            />

            <div className="mt-6 flex flex-wrap gap-3">
              {externalUrl ? (
                <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="button-primary">
                  {t("event.officialPage")}
                  <span className="sr-only">{t("event.newWindow")}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {event.venue ? (
                <a
                  href={buildKakaoMapSearchUrl(event.venue)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-secondary"
                >
                  {t("event.mapLink")}
                  <span className="sr-only">{t("event.mapNewWindow")}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {calendarUrl ? (
                <a href={calendarUrl} target="_blank" rel="noopener noreferrer" className="button-secondary">
                  {t("event.calendarLink")}
                  <span className="sr-only">{t("event.newWindow")}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>

            <SeasonHubLinks
              className="mt-8"
              hubs={getSeasonHubsForEvent(event.id)}
              today={getTodayInSeoul()}
              heading={t("event.seasonHeading")}
              localeCode={localeCode}
            />

            <EventPoster
              imageUrl={event.imageUrl}
              title={localized.title}
              {...(L.isKorean ? {} : { alt: formatMessage(t("event.posterAlt"), { title: localized.title }) })}
              className="mt-8"
              preload
            />

            <DetailFacts
              className="mt-8"
              sourceText={sourceText}
              facts={[
                { label: t("event.factTime"), value: localized.timeText, source: officialSourceFor("timeText") },
                { label: t("event.factTarget"), value: localized.target, source: officialSourceFor("target") },
                { label: t("event.factOrganizer"), value: localized.organizer },
                { label: t("event.factInquiry"), value: localized.inquiry, source: officialSourceFor("inquiry") },
              ]}
            />

            <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <section className="rounded-[1.25rem] border border-slate-200 bg-slate-50 p-6">
                <h2 className="text-xl font-bold text-gray-900">{t("event.guideHeading")}</h2>
                <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-gray-700">
                  {localized.description || t("event.noDescription")}
                </p>

                {event.program ? (
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold text-gray-900">{t("event.program")}</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                      {localized.program}
                    </p>
                  </div>
                ) : null}

                {event.performer ? (
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold text-gray-900">{t("event.performer")}</h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                      {localized.performer}
                    </p>
                  </div>
                ) : null}

                {interpretationSections.length > 0 ? (
                  <div className="mt-6 space-y-4">
                    {interpretationSections.map((section) => (
                      <section
                        key={section.title}
                        className="rounded-2xl border border-sky-100 bg-white p-5"
                      >
                        <h3 className="text-sm font-semibold text-gray-900">{section.title}</h3>
                        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-gray-600">
                          {section.items.map((item) => (
                            <li key={item} className="flex gap-2">
                              <span className="mt-1 text-sky-500">•</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                ) : null}
              </section>

              <section className="rounded-[1.25rem] border border-slate-200 bg-white p-6">
                <h2 className="text-xl font-bold text-gray-900">{t("event.sourceHeading")}</h2>
                {L.isKorean ? (
                  <p className="mt-4 text-sm leading-relaxed text-gray-600">
                    서울 열린데이터광장{" "}
                    <code className="rounded bg-white px-1.5 py-0.5 text-sky-700">서울시 문화행사 정보</code>
                    {" "}데이터를 기준으로 저장한 항목입니다.
                    {overrides.length > 0 ? " 출처를 적은 항목은 공식 누리집에서 확인한 값으로 바꿔 보여 줍니다." : null}
                  </p>
                ) : (
                  <p className="mt-4 text-sm leading-relaxed text-gray-600">
                    {fillMessage(t("event.sourceIntro"), {
                      dataset: (
                        <code key="dataset" className="rounded bg-white px-1.5 py-0.5 text-sky-700">
                          {t("event.sourceDataset")}
                        </code>
                      ),
                    })}
                    {overrides.length > 0 ? ` ${t("event.sourceOverridden")}` : null}
                  </p>
                )}

                <dl data-change-ignore className="mt-5 space-y-3 text-sm text-gray-700">
                  <div>
                    <dt className="font-semibold text-gray-900">{t("event.sourceBasis")}</dt>
                    <dd className="mt-1">{t("event.sourceBasisValue")}</dd>
                  </div>
                  {event.registeredAt ? (
                    <div>
                      <dt className="font-semibold text-gray-900">{t("event.registeredAt")}</dt>
                      <dd className="mt-1">{event.registeredAt}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="font-semibold text-gray-900">{t("event.collectedAt")}</dt>
                    <dd className="mt-1">{formatLocaleKstDateTime(localeCode, event.collectedAt) || t("event.collectedAtMissing")}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-gray-900">{t("event.sourceId")}</dt>
                    <dd className="mt-1">{event.sourceId}</dd>
                  </div>
                </dl>

              </section>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
