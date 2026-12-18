import Link from "@/components/SiteLink";
import { formatLocaleDateWithWeekday } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView, localizeSeasonHubCards } from "@/lib/i18n-view";
import {
  getSeasonHubPath,
  getSeasonHubStatus,
  hasHubDates,
  SEASON_HUB_STATUS_LABELS,
  type SeasonHub,
} from "@/lib/season-hubs";

// 행사 목록, 행사 상세, 구 페이지가 시즌 허브로 가는 정적 링크를 같은 모양으로 그린다.
// 외국어판은 카드 글이 모두 번역된 허브만 보이고(번역 전인 새 허브 카드는 숨긴다), 허브 이름·상태를 번역하고 그 언어의 날짜 표기를 쓴다. 확정 전 기간은 날짜 아래에 메모("예정, …")를 붙이고,
// 일정 발표 전 허브는 날짜 대신 허브 데이터의 안내 문구("2027 일정 발표 전")를 보인다.
export default function SeasonHubLinks({
  hubs,
  today,
  heading,
  className = "",
  localeCode = DEFAULT_LOCALE,
}: {
  hubs: SeasonHub[];
  today: string;
  heading: string;
  className?: string;
  localeCode?: string;
}) {
  const shown = localizeSeasonHubCards(localeCode, hubs);
  if (shown.length === 0) {
    return null;
  }

  const { ts, href } = getLocaleView(localeCode);

  return (
    <section className={`rounded-3xl border border-amber-100 bg-white p-6 shadow-soft ${className}`}>
      <h2 className="text-xl font-extrabold text-slate-950">{heading}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {shown.map((hub) => {
          const status = getSeasonHubStatus(hub, today);
          const { period } = hub;
          return (
            <li key={hub.slug}>
              <Link
                href={href(getSeasonHubPath(hub))}
                className="block h-full rounded-2xl border border-amber-100 bg-amber-50/40 p-4 transition-colors hover:border-amber-200 hover:bg-amber-50"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <SeasonHubStatusChip status={status} localeCode={localeCode} />
                  <span className="font-bold text-slate-950">{ts(hub.name)}</span>
                </span>
                <span className="mt-2 block text-sm leading-6 text-slate-600">
                  {hasHubDates(period) ? (
                    <>
                      {formatLocaleDateWithWeekday(localeCode, period.startDate)} ~ {formatLocaleDateWithWeekday(localeCode, period.endDate)}
                    </>
                  ) : (
                    ts(period.text)
                  )}
                </span>
                {!hasHubDates(period) || period.confirmed ? null : (
                  <span className="mt-1 block text-xs font-semibold leading-5 text-amber-800">{ts(period.memo)}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const STATUS_CHIP_CLASSES = {
  upcoming: "bg-sky-100 text-sky-700",
  ongoing: "bg-emerald-100 text-emerald-700",
  ended: "bg-slate-200 text-slate-600",
} as const;

export function SeasonHubStatusChip({
  status,
  localeCode = DEFAULT_LOCALE,
}: {
  status: keyof typeof STATUS_CHIP_CLASSES;
  localeCode?: string;
}) {
  const { ts } = getLocaleView(localeCode);

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CHIP_CLASSES[status]}`}>
      {ts(SEASON_HUB_STATUS_LABELS[status])}
    </span>
  );
}
