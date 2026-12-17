import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import DistrictCard from "@/components/districts/DistrictCard";
import DistrictSourceNotice from "@/components/districts/DistrictSourceNotice";
import { getGuidedDistricts, SEOUL_DISTRICTS } from "@/lib/districts";
import { filterByDistrict } from "@/lib/district-map";
import { filterVisibleEvents, getTodayInSeoul } from "@/lib/event-visibility";
import { getEventsIndex } from "@/lib/seoul-events";
import { getBenefitsIndex } from "@/lib/public-benefits";
import { buildPageMetadata } from "@/lib/page-metadata";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { getTranslator } from "@/lib/i18n-store";

// 외국어판은 행사·혜택 항목 번역과 함께 다음 PR에서 만든다. 지금은 한국어 글자를 메시지 목록에서 읽는다.
const t = getTranslator(DEFAULT_LOCALE);

export const metadata: Metadata = buildPageMetadata({
  title: t("districts.metaTitle"),
  description: t("districts.metaDescription"),
});

export default async function DistrictsPage() {
  const [eventsIndex, benefitsIndex] = await Promise.all([
    getEventsIndex(),
    getBenefitsIndex(),
  ]);
  const districts = getGuidedDistricts();
  const hubDistricts = SEOUL_DISTRICTS.filter((district) => !district.guide);
  const visibleEvents = filterVisibleEvents(eventsIndex.items, getTodayInSeoul());

  return (
    <div className="site-page min-h-screen">
      <section className="page-intro">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700">
            {t("districts.eyebrow")}
          </span>
          <h1 className="mt-5 max-w-4xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            {t("districts.headingLine1")}
            <br />
            {t("districts.headingLine2")}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-slate-600 sm:text-lg">
            {t("districts.lead")}
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <SummaryStat
              label={t("districts.statPages")}
              value={formatMessage(t("districts.statPagesValue"), { count: String(SEOUL_DISTRICTS.length) })}
            />
            <SummaryStat
              label={t("districts.statEvents")}
              value={formatMessage(t("districts.countValue"), { count: visibleEvents.length.toLocaleString("ko-KR") })}
            />
            <SummaryStat
              label={t("districts.statBenefits")}
              value={formatMessage(t("districts.countValue"), {
                count: benefitsIndex.items.length.toLocaleString("ko-KR"),
              })}
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                {t("districts.pickHeading")}
              </h2>
            </div>
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center rounded-xl border border-sky-200 bg-white px-4 text-sm font-bold text-sky-700 transition-colors hover:bg-sky-50"
            >
              {t("districts.allEventsLink")}
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {districts.map((district) => (
              <DistrictCard key={district.slug} district={district} />
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
            {fillMessage(t("districts.hubHeading"), { count: hubDistricts.length })}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            {t("districts.hubLead")}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {hubDistricts.map((district) => (
              <Link
                key={district.slug}
                href={`/districts/${district.slug}`}
                className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-colors hover:border-sky-200 hover:bg-sky-50"
              >
                <p className="font-bold text-slate-950">{district.name}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {fillMessage(t("districts.hubCounts"), {
                    events: filterByDistrict(visibleEvents, district.name).length,
                    benefits: filterByDistrict(benefitsIndex.items, district.name).length,
                  })}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-14 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="text-2xl font-extrabold text-slate-950">
              {t("districts.whyHeading")}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <ReasonCard title={t("districts.whySearchTitle")} text={t("districts.whySearchText")} />
              <ReasonCard title={t("districts.whyStayTitle")} text={t("districts.whyStayText")} />
              <ReasonCard title={t("districts.whyFreshTitle")} text={t("districts.whyFreshText")} />
            </div>
          </div>

          <DistrictSourceNotice
            eventCollectedAt={eventsIndex.source.collectedAt}
            benefitCollectedAt={benefitsIndex.source.collectedAt}
          />
        </section>
      </div>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-sky-100 bg-white/80 p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold text-slate-950">{value}</p>
    </div>
  );
}

function ReasonCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
      <h3 className="font-bold text-slate-950">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
    </div>
  );
}
