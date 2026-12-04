import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import DistrictMiniBenefitCard from "@/components/districts/DistrictMiniBenefitCard";
import DistrictMiniEventCard from "@/components/districts/DistrictMiniEventCard";
import DistrictSourceNotice from "@/components/districts/DistrictSourceNotice";
import {
  getDistrictBySlug,
  getDistrictPageCopy,
  getGuidedDistricts,
  isIndexedDistrict,
  SEOUL_DISTRICTS,
  type District,
  type GuidedDistrict,
} from "@/lib/districts";
import { filterVisibleEvents, getTodayInSeoul, sortEventsByStartDate } from "@/lib/event-visibility";
import { formatBenefitDeadline, groupBenefitsByField, sortBenefits } from "@/lib/benefit-utils";
import { buildBreadcrumbList, serializeJsonLd } from "@/lib/json-ld";
import { getDistrictFoodHref, getFoodIntentsByDistrict } from "@/lib/food";
import { getAllPosts, type Post } from "@/lib/posts";
import { absolutePageUrl } from "@/lib/site-config";
import { getEventsIndex, type SeoulEventSummary } from "@/lib/seoul-events";
import { getBenefitsIndex, type PublicBenefitSummary } from "@/lib/public-benefits";
import { filterByDistrict, isSeoulWideBenefit, SEOUL_WIDE_DISTRICT } from "@/lib/district-map";
import { buildPageMetadata } from "@/lib/page-metadata";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return SEOUL_DISTRICTS.map(({ slug }) => ({
    slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const district = getDistrictBySlug(slug);

  if (!district) {
    return {};
  }

  const { title, description } = getDistrictPageCopy(district);
  const metadata = buildPageMetadata({ title, description });

  return isIndexedDistrict(district) ? metadata : { ...metadata, robots: { index: false, follow: true } };
}

export default async function DistrictDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const district = getDistrictBySlug(slug);

  if (!district) {
    notFound();
  }

  const [eventsIndex, benefitsIndex, posts] = await Promise.all([
    getEventsIndex(),
    getBenefitsIndex(),
    Promise.resolve(getAllPosts()),
  ]);
  const today = getTodayInSeoul();
  const visibleEvents = sortEventsByStartDate(
    filterVisibleEvents(eventsIndex.items, today)
  );
  const allDistrictEvents = filterByDistrict(visibleEvents, district.name);
  const districtEvents = allDistrictEvents.slice(0, 6);
  const freeEventCount = allDistrictEvents.filter((event) => event.isFree).length;
  const allDistrictBenefits = sortBenefits(filterByDistrict(benefitsIndex.items, district.name));
  const districtBenefits = allDistrictBenefits.slice(0, 4);
  const seoulWideBenefitCount = benefitsIndex.items.filter(isSeoulWideBenefit).length;
  const relatedPosts = getRelatedPosts(district, posts);
  const otherDistricts = getGuidedDistricts()
    .filter((item) => item.slug !== district.slug)
    .slice(0, 4);
  const copy = getDistrictPageCopy(district);
  const structuredData = getStructuredData(district, copy.title, district.guide?.summary ?? copy.description);
  const officialLinks = [{ label: `${district.name}청`, url: district.officeUrl }];

  return (
    <div className="site-page min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <Link
          href="/districts"
          className="inline-flex min-h-11 items-center text-sm font-bold text-slate-500 transition-colors hover:text-sky-700"
        >
          <span aria-hidden="true" className="mr-1">
            ←
          </span>
          구별 가이드로 돌아가기
        </Link>

        <section className="mt-6 grid gap-8 rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
              {district.guide ? `${district.name} 로컬 가이드` : district.name}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
              {copy.heading}
            </h1>
            {district.guide ? (
              <>
                <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
                  {district.guide.editorialIntro}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {district.guide.bestFor.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">{district.intro}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <HeroStat label="진행 예정 행사" value={`${allDistrictEvents.length}건`} />
            <HeroStat label="무료 행사" value={`${freeEventCount}건`} />
            <HeroStat
              label="구 혜택"
              value={`${allDistrictBenefits.length}건`}
              note={`서울 전체 대상 ${seoulWideBenefitCount}건 별도`}
            />
          </div>
        </section>

        {district.guide ? (
          <>
            <section className="mt-10 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <DistrictEventsPanel
                district={district}
                heading={`${district.name}에서 볼 만한 최신 행사`}
                events={districtEvents}
              />

              <div className="space-y-6">
                <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
                  <h2 className="mt-2 text-xl font-extrabold text-slate-950">
                    함께 묶기 좋은 권역
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {district.guide.nearbyAreas.map((area) => (
                      <Link
                        key={area}
                        href={`/search?q=${encodeURIComponent(`서울 ${area}`)}`}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                      >
                        {area}
                      </Link>
                    ))}
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
                  <h2 className="mt-2 text-xl font-extrabold text-slate-950">
                    상황별로 바로 보기
                  </h2>
                  <div className="mt-4 space-y-3">
                    {district.guide.recommendedSituations.map((situation) => (
                      <Link
                        key={situation.label}
                        href={situation.href}
                        className="block rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50"
                      >
                        <p className="font-bold text-slate-950">{situation.label}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                          {situation.reason}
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
                  Half-Day Routes
                </p>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
                  반나절 코스 예시
                </h2>
                <div className="mt-6 space-y-4">
                  {district.guide.halfDayRoutes.map((route) => (
                    <article
                      key={route.title}
                      className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5"
                    >
                      <h3 className="font-bold text-slate-950">{route.title}</h3>
                      <p className="mt-2 text-sm font-semibold text-emerald-700">
                        {route.stops.join(" → ")}
                      </p>
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        {route.description}
                      </p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-soft sm:p-8">
                <BenefitsPanelHeader district={district} heading={`${district.name} 생활 혜택`} />

                {districtBenefits.length > 0 ? (
                  <div className="mt-6 grid gap-4 md:grid-cols-2">
                    {districtBenefits.map((benefit) => (
                      <DistrictMiniBenefitCard key={benefit.id} benefit={benefit} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="현재 연결된 혜택이 없습니다."
                    text="공공데이터포털 혜택 데이터가 갱신되면 이 영역도 함께 바뀝니다."
                  />
                )}

                <SeoulWideBenefitNote count={seoulWideBenefitCount} />
              </div>
            </section>
          </>
        ) : (
          <>
            <section className="mt-10">
              <DistrictEventsPanel
                district={district}
                heading={`${district.name} 다가오는 행사`}
                events={districtEvents}
              />
            </section>

            <section className="mt-10 rounded-3xl border border-blue-100 bg-white p-6 shadow-soft sm:p-8">
              <BenefitsPanelHeader
                district={district}
                heading={`${district.name} 생활 혜택 ${allDistrictBenefits.length}건`}
              />

              {allDistrictBenefits.length > 0 ? (
                <BenefitFieldGroups benefits={allDistrictBenefits} />
              ) : (
                <EmptyState
                  title="현재 연결된 혜택이 없습니다."
                  text="공공데이터포털 혜택 데이터가 갱신되면 이 영역도 함께 바뀝니다."
                />
              )}

              <SeoulWideBenefitNote count={seoulWideBenefitCount} />
            </section>
          </>
        )}

        <section className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
              같이 읽기 좋은 서울 정보글
            </h2>
            {relatedPosts.length > 0 ? (
              <div className="mt-6 grid gap-4">
                {relatedPosts.map((post) => (
                  <Link
                    key={post.slug}
                    href={`/blog/${post.slug}`}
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
              <EmptyState
                title="아직 직접 연결된 정보글이 없습니다."
                text="서울 동네별 정보글이 늘어나면 이 영역에 자동으로 연결됩니다."
              />
            )}
          </div>

          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-soft">
              <h2 className="text-xl font-extrabold text-slate-950">
                공식 확인 링크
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
            />
          </div>
        </section>

        {district.guide ? <DistrictFoodSection district={district} /> : null}

        <section className="mt-10 rounded-3xl border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
                다른 구도 이어서 보기
              </h2>
            </div>
            <Link
              href="/districts"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              전체 구 보기
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {otherDistricts.map((item) => (
              <Link
                key={item.slug}
                href={`/districts/${item.slug}`}
                className="rounded-2xl border border-slate-100 bg-slate-50 p-4 transition-colors hover:border-sky-200 hover:bg-sky-50"
              >
                <p className="font-bold text-slate-950">{item.name}</p>
                <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-600">
                  {item.guide.summary}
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
  district,
  heading,
  events,
}: {
  district: District;
  heading: string;
  events: SeoulEventSummary[];
}) {
  return (
    <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
            {heading}
          </h2>
        </div>
        <Link
          href={`/events?district=${encodeURIComponent(district.name)}`}
          className="inline-flex min-h-11 items-center rounded-xl border border-sky-200 px-4 text-sm font-bold text-sky-700 transition-colors hover:bg-sky-50"
        >
          전체 행사에서 찾기
        </Link>
      </div>

      {events.length > 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <DistrictMiniEventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="현재 연결된 구별 행사가 없습니다."
          text="서울 전체 행사 데이터가 갱신되면 이 영역도 함께 바뀝니다."
        />
      )}
    </div>
  );
}

function BenefitsPanelHeader({ district, heading }: { district: District; heading: string }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
          {heading}
        </h2>
      </div>
      <Link
        href={`/benefits?district=${encodeURIComponent(district.name)}`}
        className="inline-flex min-h-11 items-center rounded-xl border border-blue-200 px-4 text-sm font-bold text-blue-700 transition-colors hover:bg-blue-50"
      >
        전체 혜택에서 찾기
      </Link>
    </div>
  );
}

function BenefitFieldGroups({ benefits }: { benefits: PublicBenefitSummary[] }) {
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-2">
      {groupBenefitsByField(benefits).map(({ field, items }) => (
        <section key={field} className="rounded-2xl border border-blue-100 bg-blue-50/30 p-5">
          <h3 className="flex items-baseline justify-between gap-3 font-bold text-slate-950">
            {field}
            <span className="text-sm font-semibold text-blue-700">{items.length}건</span>
          </h3>
          <ul className="mt-3 divide-y divide-blue-100">
            {items.map((benefit) => (
              <li key={benefit.id} className="py-2.5">
                <Link
                  href={`/benefits/${benefit.id}`}
                  className="text-sm font-semibold leading-6 text-slate-900 hover:text-blue-700"
                >
                  {benefit.title}
                </Link>
                <p className="line-clamp-2 text-xs text-slate-500">{formatBenefitDeadline(benefit)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function SeoulWideBenefitNote({ count }: { count: number }) {
  return (
    <p className="mt-6 text-sm leading-6 text-slate-600">
      서울 전체를 대상으로 하는 혜택 {count}건은 따로 모았습니다.{" "}
      <Link
        href={`/benefits?district=${encodeURIComponent(SEOUL_WIDE_DISTRICT)}`}
        className="inline-flex min-h-11 items-center font-bold text-blue-700 underline underline-offset-4"
      >
        서울 전체 대상 혜택 보기
      </Link>
    </p>
  );
}

function DistrictFoodSection({ district }: { district: GuidedDistrict }) {
  const foodIntents = getFoodIntentsByDistrict(district.slug).slice(0, 2);

  return (
    <section className="mt-10 rounded-3xl border border-emerald-100 bg-white p-6 shadow-soft sm:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-950">
            나들이 전후 식사도 같이 보기
          </h2>
        </div>
        <Link
          href={getDistrictFoodHref(district)}
          className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 px-4 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
        >
          {district.name} 먹거리 보기
        </Link>
      </div>
      {foodIntents.length > 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {foodIntents.map((intent) => (
            <Link
              key={intent.id}
              href={getDistrictFoodHref(district)}
              className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5 transition-colors hover:border-emerald-200 hover:bg-emerald-50"
            >
              <p className="font-bold text-slate-950">{intent.title}</p>
              <p className="mt-2 text-sm font-semibold text-emerald-700">
                {intent.area}
              </p>
              <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                {intent.description}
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
    <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
      <p className="font-bold text-slate-950">{title}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
    </div>
  );
}

function getRelatedPosts(district: District, posts: Post[]) {
  const terms = [
    ...getDistrictTerms(district),
    ...(district.guide?.bestFor ?? []).map(normalizeText),
    ...(district.guide?.keywords ?? []).map(normalizeText),
  ];

  return posts
    .filter((post) => {
      const haystack = normalizeText(
        [post.title, post.summary, post.category, ...post.tags].join(" ")
      );
      return terms.some((term) => haystack.includes(term));
    })
    .slice(0, 3);
}

function getDistrictTerms(district: District) {
  return [district.name, district.name.replace(/구$/, ""), ...(district.guide?.nearbyAreas ?? [])]
    .map(normalizeText)
    .filter(Boolean);
}

function normalizeText(value: string) {
  return value.replace(/\s+/g, "").toLowerCase();
}

function getStructuredData(district: District, name: string, description: string) {
  const path = `/districts/${district.slug}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name,
        url: absolutePageUrl(path),
        description,
      },
      buildBreadcrumbList([
        { name: "홈", path: "/" },
        { name: "구별 가이드", path: "/districts" },
        { name: district.name, path },
      ]),
    ],
  };
}
