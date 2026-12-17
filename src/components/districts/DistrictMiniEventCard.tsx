import Link from "@/components/SiteLink";
import type { SeoulEventSummary } from "@/lib/seoul-events";
import { formatLocaleEventPeriod } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView } from "@/lib/i18n-view";

// 구 페이지의 행사 카드. 외국어판은 카드 칸을 번역한 행사(i18n-view.ts localizeItems)를 받는다.
export default function DistrictMiniEventCard({
  event,
  localeCode = DEFAULT_LOCALE,
}: {
  event: SeoulEventSummary;
  localeCode?: string;
}) {
  const { t, href } = getLocaleView(localeCode);
  const eventHref = href(`/events/${event.id}`);

  return (
    <article className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm transition-all hover:border-sky-200 hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700">
          {event.category || t("district.eventFallbackCategory")}
        </span>
        {event.isFree ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
            {t("district.eventFree")}
          </span>
        ) : null}
      </div>

      <h3 className="mt-3 line-clamp-2 text-base font-bold leading-6 text-slate-950">
        <Link href={eventHref} className="hover:text-sky-700">
          {event.title}
        </Link>
      </h3>
      <p className="mt-2 text-sm font-semibold text-sky-700">
        {formatLocaleEventPeriod(localeCode, event, t("card.eventNoSchedule"))}
      </p>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
        {event.venue || event.district || t("district.fallbackPlace")}
      </p>

      <Link
        href={eventHref}
        className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-sky-700 transition-colors hover:text-sky-900"
      >
        {t("district.moreLink")}
        <span aria-hidden="true" className="ml-1">
          →
        </span>
      </Link>
    </article>
  );
}
