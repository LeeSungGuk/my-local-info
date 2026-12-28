import Link from "@/components/SiteLink";
import type { TodayAndWeekDigest, TodayAndWeekGroup } from "@/lib/event-visibility";
import { formatLocaleDateWithWeekday, formatLocaleShortDate, formatLocaleWeekday } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { getLocaleView, type LocaleView } from "@/lib/i18n-view";

interface DigestEvent {
  id: string;
  title: string;
  district: string;
  // 외국어판은 구 이름을 번역해 따로 둔다(구는 한국어 값 그대로).
  districtLabel?: string;
  startDate: string;
  endDate: string;
}

// 한국어판에만 보이는 문구라 번역 원문 목록에 넣지 않는다.
const CLOSED_TODAY_NOTE = "오늘 쉰다고 적힌 곳은 뺐습니다.";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day, weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] };
}

function formatShortDate(date: string, today: string) {
  const { year, month, day, weekday } = parseDate(date);
  return year === parseDate(today).year ? `${month}.${day}(${weekday})` : `${year}.${month}.${day}`;
}

// 한국어는 "12.11(금)" 표기, 외국어는 그 언어의 짧은 날짜다.
function formatShortPeriod(localeCode: string, first: string, last: string, today: string) {
  const format = (date: string) =>
    localeCode === DEFAULT_LOCALE ? formatShortDate(date, today) : formatLocaleShortDate(localeCode, date, today);
  return first === last ? format(first) : `${format(first)} ~ ${format(last)}`;
}

function formatGroupLabel(L: LocaleView, group: TodayAndWeekGroup, startDate: string) {
  if (group === "startsToday") {
    return L.t("events.digestStartsToday");
  }

  if (group === "ongoing") {
    return L.t("events.digestOngoing");
  }

  return formatMessage(L.t("events.digestStartsOn"), { weekday: formatLocaleWeekday(L.localeCode, startDate) });
}

export default function EventsTodayWeekDigest({
  digest,
  listAnchor,
  localeCode = DEFAULT_LOCALE,
}: {
  digest: TodayAndWeekDigest<DigestEvent>;
  listAnchor: string;
  localeCode?: string;
}) {
  const { today, openTodayCount, startsThisWeekCount, highlights } = digest;

  if (highlights.length === 0 && openTodayCount === 0 && !startsThisWeekCount) {
    return null;
  }

  const L = getLocaleView(localeCode);
  const { t } = L;

  return (
    <section aria-labelledby="today-week-heading" className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 sm:pt-6">
      <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="today-week-heading" className="text-lg font-extrabold text-slate-950 sm:text-xl">
            {t("events.digestHeading")}
          </h2>
          <p className="text-xs text-slate-500">{fillMessage(t("events.digestAsOf"), { date: formatLocaleDateWithWeekday(localeCode, today) })}</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          <strong className="font-bold text-slate-950">{fillMessage(t("events.digestOpenToday"), { count: openTodayCount })}</strong>
          {startsThisWeekCount !== null ? (
            <>
              <span className="text-slate-400"> · </span>
              <strong className="font-bold text-slate-950">{fillMessage(t("events.digestStartsThisWeek"), { count: startsThisWeekCount })}</strong>
            </>
          ) : null}
        </p>
        {L.isKorean ? <p className="text-xs text-slate-500">{CLOSED_TODAY_NOTE}</p> : null}
        {highlights.length > 0 ? (
          <ul className="mt-2 divide-y divide-slate-100">
            {highlights.map(({ event, group }) => (
              <li key={event.id}>
                <Link href={L.href(`/events/${event.id}`)} className="flex items-center gap-3 py-2 hover:text-sky-800">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 sm:text-base">{event.title}</span>
                    <span className="block text-xs text-slate-500">
                      {formatShortPeriod(localeCode, event.startDate || event.endDate, event.endDate || event.startDate, today)} ·{" "}
                      {event.districtLabel ?? event.district}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                    {formatGroupLabel(L, group, event.startDate)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <a href={`#${listAnchor}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-sky-700 hover:text-sky-900">
          {t("events.digestSeeAll")}
        </a>
      </div>
    </section>
  );
}
