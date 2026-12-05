import Link from "next/link";
import type { TodayAndWeekDigest, TodayAndWeekGroup } from "@/lib/event-visibility";
import { formatHubDate } from "@/lib/season-hubs";

interface DigestEvent {
  id: string;
  title: string;
  district: string;
  startDate: string;
  endDate: string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function parseDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day, weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] };
}

function formatShortDate(date: string, today: string) {
  const { year, month, day, weekday } = parseDate(date);
  return year === parseDate(today).year ? `${month}.${day}(${weekday})` : `${year}.${month}.${day}`;
}

function formatShortPeriod(first: string, last: string, today: string) {
  return first === last ? formatShortDate(first, today) : `${formatShortDate(first, today)} ~ ${formatShortDate(last, today)}`;
}

function formatGroupLabel(group: TodayAndWeekGroup, startDate: string) {
  if (group === "startsToday") {
    return "오늘 시작";
  }

  if (group === "ongoing") {
    return "진행 중";
  }

  return `${parseDate(startDate).weekday}요일 시작`;
}

export default function EventsTodayWeekDigest({
  digest,
  listAnchor,
  totalCount,
}: {
  digest: TodayAndWeekDigest<DigestEvent>;
  listAnchor: string;
  totalCount: number;
}) {
  if (digest.highlights.length === 0) {
    return null;
  }

  const { today, openTodayCount, startsThisWeekCount } = digest;

  return (
    <section aria-labelledby="today-week-heading" className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 sm:pt-6">
      <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="today-week-heading" className="text-lg font-extrabold text-slate-950 sm:text-xl">
            오늘·이번 주 서울 행사
          </h2>
          <p className="text-xs text-slate-500">{formatHubDate(today)} 기준</p>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          <strong className="font-bold text-slate-950">오늘 열리는 행사 {openTodayCount}건</strong>
          {startsThisWeekCount !== null ? (
            <>
              <span className="text-slate-400"> · </span>
              <strong className="font-bold text-slate-950">이번 주 새로 시작 {startsThisWeekCount}건</strong>
            </>
          ) : null}
        </p>
        <ul className="mt-2 divide-y divide-slate-100">
          {digest.highlights.map(({ event, group }) => (
            <li key={event.id}>
              <Link href={`/events/${event.id}`} className="flex items-center gap-3 py-2 hover:text-sky-800">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900 sm:text-base">{event.title}</span>
                  <span className="block text-xs text-slate-500">
                    {formatShortPeriod(event.startDate || event.endDate, event.endDate || event.startDate, today)} ·{" "}
                    {event.district}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700">
                  {formatGroupLabel(group, event.startDate)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <a href={`#${listAnchor}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-sky-700 hover:text-sky-900">
          아래 전체 목록 {totalCount}건 보기
        </a>
      </div>
    </section>
  );
}
