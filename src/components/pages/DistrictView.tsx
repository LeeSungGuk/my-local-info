import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import { notFound } from "next/navigation";
import DistrictMiniBenefitCard from "@/components/districts/DistrictMiniBenefitCard";
import DistrictMiniEventCard from "@/components/districts/DistrictMiniEventCard";
import DistrictSourceNotice from "@/components/districts/DistrictSourceNotice";
import SeasonHubLinks from "@/components/seasons/SeasonHubLinks";
import {
  getDistrictBySlug,
  getDistrictIndexVerdicts,
  getDistrictPageCopy,
  getNeighborDistricts,
  type District,
  type GuidedDistrict,
} from "@/lib/districts";
import { filterVisibleEvents, getTodayInSeoul, sortEventsForListing } from "@/lib/event-visibility";
import { formatBenefitDeadline, groupBenefitsByField, sortBenefits } from "@/lib/benefit-utils";
import { buildBreadcrumbList, serializeJsonLd } from "@/lib/json-ld";
import { getDistrictFoodHref, getFoodIntentsByDistrict } from "@/lib/food";
import { getAllPosts } from "@/lib/posts";
import { DISTRICT_RELATED_POST_COUNT, getDistrictRelatedPosts } from "@/lib/related-posts";
import { absolutePageUrl } from "@/lib/site-config";
import { getEventsIndex, type SeoulEventSummary } from "@/lib/seoul-events";
import { getBenefitsIndex, type PublicBenefitSummary } from "@/lib/public-benefits";
import { filterByDistrict, isSeoulWideBenefit, SEOUL_WIDE_DISTRICT } from "@/lib/district-map";
import { withNoindex } from "@/lib/index-policy";
import { getSeasonHubsForDistrict } from "@/lib/season-hubs";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { DISTRICT_FOOD_INTENT_COUNT } from "@/lib/i18n-sources";
import {
  EVENT_CARD_FIELDS,
  getLocaleView,
  localizeBenefitCard,
  localizedSearchHref,
  localizeItems,
  POST_CARD_FIELDS,
  type LocaleView,
} from "@/lib/i18n-view";

const DISTRICT_EVENT_COUNT = 6;
const GUIDED_DISTRICT_BENEFIT_COUNT = 4;

type BenefitCard = PublicBenefitSummary & { highlight: string };

function districtFromPath(koreanPath: string) {
  return getDistrictBySlug(koreanPath.split("/").filter(Boolean).at(-1) ?? "");
}

// 구 페이지(/districts/{구}/). 한국어 경로와 외국어 경로가 함께 쓴다. 색인 여부는 언어와 상관없이 한국어판 판정을 따른다.
export async function buildDistrictMetadata(localeCode: string, koreanPath: string): Promise<Metadata> {
  const district = districtFromPath(koreanPath);

  if (!district) {
    return {};
  }

  const { ts } = getLocaleView(localeCode);
  const { title, description } = getDistrictPageCopy(district);
  const metadata = buildLocalizedPageMetadata(localeCode, koreanPath, { title: ts(title), description: ts(description) });
  const { items } = await getBenefitsIndex();
  const verdict = getDistrictIndexVerdicts(items).find((candidate) => candidate.district === district);

  return verdict?.indexed ? metadata : withNoindex(metadata);
}

// 외국어판의 행사·혜택·글 목록은 번역된 항목만 보여 준다. 행사·혜택 수는 데이터 전체 수다.
export default async function DistrictView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const district = districtFromPath(koreanPath);

  if (!district) {
    notFound();
  }

  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  const [eventsIndex, benefitsIndex, posts] = await Promise.all([
    getEventsIndex(),
    getBenefitsIndex(),
    Promise.resolve(getAllPosts()),
  ]);
  const today = getTodayInSeoul();
  const visibleEvents = sortEventsForListing(filterVisibleEvents(eventsIndex.items, today), today);
  const allDistrictEvents = filterByDistrict(visibleEvents, district.name);
  const districtEvents = localizeItems(localeCode, allDistrictEvents, EVENT_CARD_FIELDS).slice(0, DISTRICT_EVENT_COUNT);
  const freeEventCount = allDistrictEvents.filter((event) => event.isFree).length;
  const allDistrictBenefits = sortBenefits(filterByDistrict(benefitsIndex.items, district.name));
  const localizedBenefits = allDistrictBenefits.flatMap((benefit) => localizeBenefitCard(localeCode, benefit) ?? []);
  const districtBenefits = localizedBenefits.slice(0, GUIDED_DISTRICT_BENEFIT_COUNT);
  const seoulWideBenefitCount = benefitsIndex.items.filter(isSeoulWideBenefit).length;
  const relatedPosts = localizeItems(
    localeCode,
    getDistrictRelatedPosts(district.name, posts, posts.length),
    POST_CARD_FIELDS,
  ).slice(0, DISTRICT_RELATED_POST_COUNT);
  const otherDistricts = getNeighborDistricts(district);
  const copy = getDistrictPageCopy(district);
  const structuredData = getStructuredData(L, district, ts(copy.title), ts(district.guide?.summary ?? copy.description));
  const officialLinks = [
    { label: formatMessage(t("district.officeLink"), { district: ts(district.name) }), url: district.officeUrl },
  ];

  return (
    <div className="site-page min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href={L.href("/districts")}
          className="inline-flex min-h-11 items-center text-sm font-bold text-slate-500 transition-colors hover:text-sky-700"
        >
          <span aria-hidden="true" className="mr-1">
            ←
          </span>
          {t("district.backLink")}
        </Link>

        <section className="mt-6 grid gap-8 rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
              {district.guide ? formatMessage(t("district.guideBadge"), { district: ts(district.name) }) : ts(district.name)}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
              {ts(copy.heading)}
            </h1>
            {district.guide ? (
              <>
                <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
                  {ts(district.guide.editorialIntro)}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {district.guide.bestFor.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700"
                    >
                      {ts(label)}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">{ts(district.intro)}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <HeroStat
              label={t("district.statUpcomingEvents")}
              value={formatMessage(t("district.countValue"), { count: String(allDistrictEvents.length) })}
            />
            <HeroStat
              label={t("district.statFreeEvents")}
              value={formatMessage(t("district.countValue"), { count: String(freeEventCount) })}
            />
            <HeroStat
              label={t("district.statBenefits")}
              value={formatMessage(t("district.countValue"), { count: String(allDistrictBenefits.length) })}
              note={formatMessage(t("district.statSeoulWideNote"), { count: String(seoulWideBenefitCount) })}
            />
          </div>
        </section>

        <SeasonHubLinks
          className="mt-10"
          hubs={getSeasonHubsForDistrict(district.slug)}
          today={today}
          heading={formatMessage(t("district.seasonHubsHeading"), { district: ts(district.name) })}
          localeCode={localeCode}
        />

        {district.guide ? (
          <>
            <section className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <DistrictEventsPanel
                L={L}
                district={district}
                heading={ts(copy.eventsHeading)}
                events={districtEvents}
              />

              <div className="space-y-6">
                <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
                  <h2 className="mt-2 text-xl font-extrabold text-slate-950">
                    {t("district.nearbyAreasHeading")}
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {district.guide.nearbyAreas.map((area) => (
                      <Link
                        key={area}
                        href={localizedSearchHref(L, `서울 ${area}`, ts(area))}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                      >
                        {ts(area)}
                      </Link>
                    ))}
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
                  <h2 className="mt-2 text-xl font-extrabold text-slate-950">
                    {t("district.situationsHeading")}
                  </h2>
                  <div className="mt-4 space-y-3">
                    {district.guide.recommendedSituations.map((situation) => (
                      <Link
                        key={situation.label}
                        href={L.href(situation.href)}
                        className="block rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50"
                      >
                        <p className="font-bold text-slate-950">{ts(situation.label)}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                          {ts(situation.reason)}
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>
            </section>

            <section className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
              <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-soft sm:p-8">
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-emerald-600">
                  {t("district.routesEyebrow")}
                </p>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
                  {t("district.routesHeading")}
                </h2>
                <div className="mt-6 space-y-4">
                  {district.guide.halfDayRoutes.map((route) => (
                    <article
                      key={route.title}
                      className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5"
                    >
                      <h3 className="font-bold text-slate-950">{ts(route.title)}</h3>
                      <p className="mt-2 text-sm font-semibold text-emerald-700">
                        {route.stops.map(ts).join(" → ")}
                      </p>
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {ts(route.description)}
                      </p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-soft sm:p-8">
                <BenefitsPanelHeader
                  L={L}
                  district={district}
                  heading={formatMessage(t("district.benefitsHeading"), { district: ts(district.name) })}
                />

                {districtBenefits.length > 0 ? (
                  <div className="mt-6 grid gap-4 md:grid-cols-2">
                    {districtBenefits.map((benefit) => (
                      <DistrictMiniBenefitCard key={benefit.id} benefit={benefit} localeCode={localeCode} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title={t("district.noBenefitsTitle")} text={t("district.noBenefitsText")} />
                )}

                <SeoulWideBenefitNote L={L} count={seoulWideBenefitCount} />
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="mt-10">
              <DistrictEventsPanel
                L={L}
                district={district}
                heading={ts(copy.eventsHeading)}
                events={districtEvents}
              />
            </section>

            <section className="mt-10 rounded-3xl border border-blue-100 bg-white p-6 shadow-soft sm:p-8">
              <BenefitsPanelHeader
                L={L}
                district={district}
                heading={formatMessage(t("district.benefitsHeadingWithCount"), {
                  district: ts(district.name),
                  count: String(localizedBenefits.length),
                })}
              />

              {localizedBenefits.length > 0 ? (
                <BenefitFieldGroups L={L} benefits={localizedBenefits} />
              ) : (
                <EmptyState title={t("district.noBenefitsTitle")} text={t("district.noBenefitsText")} />
              )}

              <SeoulWideBenefitNote L={L} count={seoulWideBenefitCount} />
            </section>
          </>
        )}

        <section className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
              {t("district.postsHeading")}
            </h2>
            {relatedPosts.length > 0 ? (
              <div className="mt-6 grid gap-4">
                {relatedPosts.map((post) => (
                  <Link
                    key={post.slug}
                    href={L.href(`/blog/${post.slug}`)}
                    className="rounded-2xl border border-sky-100 bg-sky-50/40 p-5 transition-colors hover:border-sky-200 hover:bg-sky-50"
                  >
                    <p className="text-xs font-bold text-sky-700">{post.category}</p>
                    <h3 className="mt-2 line-clamp-2 text-lg font-bold text-slate-950">
                      {post.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                      {post.summary}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title={t("district.noPostsTitle")} text={t("district.noPostsText")} />
            )}
          </div>

          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
              <h2 className="text-xl font-extrabold text-slate-950">
                {t("district.officialLinksHeading")}
              </h2>
              <div className="mt-4 space-y-3">
                {officialLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm font-bold text-slate-700 transition-colors hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                  >
                    {link.label}
                    <span aria-hidden="true" className="ml-1">
                      ↗
                    </span>
                  </a>
                ))}
              </div>
            </section>

            <DistrictSourceNotice
              eventCollectedAt={eventsIndex.source.collectedAt}
              benefitCollectedAt={benefitsIndex.source.collectedAt}
              localeCode={localeCode}
            />
          </div>
        </section>

        {district.guide ? <DistrictFoodSection L={L} district={district} /> : null}

        <section className="mt-10 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
                {t("district.otherDistrictsHeading")}
              </h2>
            </div>
            <Link
              href={L.href("/districts")}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              {t("district.allDistrictsLink")}
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {otherDistricts.map((item) => (
              <Link
                key={item.slug}
                href={L.href(`/districts/${item.slug}`)}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50"
              >
                <p className="font-bold text-slate-950">{ts(item.name)}</p>
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">
                  {ts(item.guide?.summary ?? item.intro ?? "")}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function DistrictEventsPanel({
  L,
  district,
  heading,
  events,
}: {
  L: LocaleView;
  district: District;
  heading: string;
  events: SeoulEventSummary[];
}) {
  const { t } = L;

  return (
    <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
            {heading}
          </h2>
        </div>
        <Link
          href={L.href(`/events?district=${encodeURIComponent(district.name)}`)}
          className="inline-flex min-h-11 items-center rounded-xl border border-sky-200 px-4 text-sm font-bold text-sky-700 transition-colors hover:bg-sky-50"
        >
          {t("district.findInAllEvents")}
        </Link>
      </div>

      {events.length > 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <DistrictMiniEventCard key={event.id} event={event} localeCode={L.localeCode} />
          ))}
        </div>
      ) : (
        <EmptyState title={t("district.noEventsTitle")} text={t("district.noEventsText")} />
      )}
    </div>
  );
}

function BenefitsPanelHeader({ L, district, heading }: { L: LocaleView; district: District; heading: string }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
          {heading}
        </h2>
      </div>
      <Link
        href={L.href(`/benefits?district=${encodeURIComponent(district.name)}`)}
        className="inline-flex min-h-11 items-center rounded-xl border border-blue-200 px-4 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-50"
      >
        {L.t("district.findInAllBenefits")}
      </Link>
    </div>
  );
}

function BenefitFieldGroups({ L, benefits }: { L: LocaleView; benefits: BenefitCard[] }) {
  const { t } = L;
  const deadlineLabels = { alwaysOpen: t("card.benefitAlwaysOpen"), checkDetail: t("card.benefitCheckDetail") };

  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      {groupBenefitsByField(benefits, t("card.benefitOtherField")).map(({ field, items }) => (
        <section key={field} className="rounded-2xl border border-blue-100 bg-blue-50/30 p-5">
          <h3 className="flex items-baseline justify-between gap-3 font-bold text-slate-950">
            {field}
            <span className="text-sm font-semibold text-blue-700">
              {fillMessage(t("district.countValue"), { count: items.length })}
            </span>
          </h3>
          <ul className="mt-3 divide-y divide-blue-100">
            {items.map((benefit) => (
              <li key={benefit.id} className="py-2.5">
                <Link
                  href={L.href(`/benefits/${benefit.id}`)}
                  className="text-sm font-semibold leading-6 text-slate-900 hover:text-blue-700"
                >
                  {benefit.title}
                </Link>
                <p className="line-clamp-2 text-xs text-slate-500">{formatBenefitDeadline(benefit, deadlineLabels)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function SeoulWideBenefitNote({ L, count }: { L: LocaleView; count: number }) {
  return (
    <p className="mt-6 text-sm leading-6 text-slate-600">
      {fillMessage(L.t("district.seoulWideNote"), { count })}{" "}
      <Link
        href={L.href(`/benefits?district=${encodeURIComponent(SEOUL_WIDE_DISTRICT)}`)}
        className="inline-flex min-h-11 items-center font-bold text-blue-700 underline underline-offset-4"
      >
        {L.t("district.seoulWideLink")}
      </Link>
    </p>
  );
}

function DistrictFoodSection({ L, district }: { L: LocaleView; district: GuidedDistrict }) {
  const { t, ts } = L;
  const foodIntents = getFoodIntentsByDistrict(district.slug).slice(0, DISTRICT_FOOD_INTENT_COUNT);
  const foodHref = L.href(getDistrictFoodHref(district));

  return (
    <section className="mt-10 rounded-3xl border border-emerald-100 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
            {t("district.foodHeading")}
          </h2>
        </div>
        <Link
          href={foodHref}
          className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 px-4 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
        >
          {fillMessage(t("district.foodLink"), { district: ts(district.name) })}
        </Link>
      </div>
      {foodIntents.length > 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {foodIntents.map((intent) => (
            <Link
              key={intent.id}
              href={foodHref}
              className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5 transition-colors hover:border-emerald-200 hover:bg-emerald-50"
            >
              <p className="font-bold text-slate-950">{ts(intent.title)}</p>
              <p className="mt-2 text-sm font-semibold text-emerald-700">
                {ts(intent.area)}
              </p>
              <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                {ts(intent.description)}
              </p>
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function HeroStat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-950">{value}</p>
      {note ? <p className="mt-1 text-xs font-medium text-slate-500">{note}</p> : null}
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div data-change-ignore className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
      <p className="font-bold text-slate-950">{title}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
    </div>
  );
}

// 외국어판은 그 언어의 주소와 inLanguage를 쓴다. 이동 경로의 홈처럼 아직 외국어판이 없는 페이지는 한국어 주소다.
function getStructuredData(L: LocaleView, district: District, name: string, description: string) {
  const path = L.href(`/districts/${district.slug}`);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name,
        url: absolutePageUrl(path),
        description,
        ...(L.isKorean ? {} : { inLanguage: L.langTag }),
      },
      buildBreadcrumbList([
        { name: L.t("nav.home"), path: L.href("/") },
        { name: L.t("nav.districts"), path: L.href("/districts") },
        { name: L.ts(district.name), path },
      ]),
    ],
  };
}
