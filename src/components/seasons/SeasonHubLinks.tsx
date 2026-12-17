import Link from "@/components/SiteLink";
import {
  formatHubDate,
  getSeasonHubPath,
  getSeasonHubStatus,
  SEASON_HUB_STATUS_LABELS,
  type SeasonHub,
} from "@/lib/season-hubs";

// 행사 목록, 행사 상세, 구 페이지가 시즌 허브로 가는 정적 링크를 같은 모양으로 그린다.
export default function SeasonHubLinks({
  hubs,
  today,
  heading,
  className = "",
}: {
  hubs: SeasonHub[];
  today: string;
  heading: string;
  className?: string;
}) {
  if (hubs.length === 0) {
    return null;
  }

  return (
    <section className={`rounded-3xl border border-amber-100 bg-white p-6 shadow-soft ${className}`}>
      <h2 className="text-xl font-extrabold text-slate-950">{heading}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {hubs.map((hub) => {
          const status = getSeasonHubStatus(hub, today);
          return (
            <li key={hub.slug}>
              <Link
                href={getSeasonHubPath(hub)}
                className="block h-full rounded-2xl border border-amber-100 bg-amber-50/40 p-4 transition-colors hover:border-amber-200 hover:bg-amber-50"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <SeasonHubStatusChip status={status} />
                  <span className="font-bold text-slate-950">{hub.name}</span>
                </span>
                <span className="mt-2 block text-sm leading-6 text-slate-600">
                  {formatHubDate(hub.period.startDate)} ~ {formatHubDate(hub.period.endDate)}
                </span>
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

export function SeasonHubStatusChip({ status }: { status: keyof typeof STATUS_CHIP_CLASSES }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CHIP_CLASSES[status]}`}>
      {SEASON_HUB_STATUS_LABELS[status]}
    </span>
  );
}
