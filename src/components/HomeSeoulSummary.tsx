import Link from "@/components/SiteLink";
import type { HomeSummaryMetrics } from "@/lib/home-summary";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView } from "@/lib/i18n-view";

interface HomeSeoulSummaryProps {
  summary: HomeSummaryMetrics;
  localeCode?: string;
}

// 외국어판도 수는 데이터 전체 수다. 숫자와 날짜는 그 언어 표기로 쓴다.
export default function HomeSeoulSummary({ summary, localeCode = DEFAULT_LOCALE }: HomeSeoulSummaryProps) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const numberLocale = L.isKorean ? "ko-KR" : L.langTag;
  const formatCount = (count: number) => formatMessage(t("home.count"), { count: count.toLocaleString(numberLocale) });
  const today = formatLocaleDate(localeCode, summary.today);
  const hasClosingBenefits = summary.closingBenefitsThisWeekCount > 0;
  const cards: {
    label: string;
    value: string;
    note: string;
    accentClassName: string;
    href: string;
    ctaLabel?: string;
  }[] = [
    {
      label: t("home.summaryOngoingLabel"),
      value: formatCount(summary.ongoingEventsCount),
      note: formatMessage(t("home.summaryOngoingNote"), { date: today }),
      accentClassName: "border-sky-200 bg-sky-50/80 text-sky-700",
      href: L.href("/events?view=ongoing"),
    },
    {
      label: t("home.summaryClosingLabel"),
      value: formatCount(summary.closingBenefitsThisWeekCount),
      note: hasClosingBenefits
        ? formatMessage(t("home.summaryClosingNote"), { date: formatLocaleDate(localeCode, summary.weekEnd) })
        : t("home.summaryNoClosing"),
      accentClassName: "border-blue-200 bg-blue-50/80 text-blue-700",
      href: L.href(hasClosingBenefits ? "/benefits?view=closing-this-week" : "/benefits"),
      ctaLabel: hasClosingBenefits ? undefined : t("home.allBenefits"),
    },
    {
      label: t("home.summaryFreeLabel"),
      value: formatCount(summary.freeEventsCount),
      note: t("home.summaryFreeNote"),
      accentClassName: "border-cyan-200 bg-cyan-50/80 text-cyan-700",
      href: L.href("/events?view=free"),
    },
    {
      label: t("home.summaryIndoorLabel"),
      value: formatCount(summary.indoorRecommendationsCount),
      note: t("home.summaryIndoorNote"),
      accentClassName: "border-indigo-200 bg-indigo-50/80 text-indigo-700",
      href: L.href("/events?view=indoor"),
    },
  ];

  return (
    <section className="home-section">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white/50">
        <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-sky-700">{t("home.summaryEyebrow")}</p>
              <h2 className="mt-2 text-xl font-bold leading-relaxed tracking-tight text-slate-950 sm:text-2xl">
                {t("home.summaryHeading")}
              </h2>
            </div>
            <p data-change-ignore className="text-sm text-slate-500">{fillMessage(t("home.summaryBasis"), { date: today })}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px bg-slate-200 lg:grid-cols-4">
          {cards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="group block bg-background px-4 py-5 transition-colors hover:bg-slate-50 sm:px-7"
            >
              <article>
                <div className={`inline-flex text-xs font-semibold ${card.accentClassName}`}>
                  {card.label}
                </div>
                <p className="mt-3 font-serif text-4xl tracking-tight text-slate-950">
                  {card.value}
                </p>
                <p className="mt-2 text-xs leading-6 text-slate-500">{card.note}</p>
                <p className="mt-4 inline-flex items-center text-sm font-semibold text-slate-700 transition-colors group-hover:text-sky-700">
                  {card.ctaLabel ?? t("home.summaryGo")}
                  <svg aria-hidden="true" className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </p>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
