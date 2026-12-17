"use client";

import Link from "@/components/SiteLink";
import type { SeoulEventSummary } from "@/lib/seoul-events";
import { filterVisibleEvents, sortEventsForListing } from "@/lib/event-visibility";
import { fillMessage, formatMessage } from "@/lib/i18n-format";
import type { LocalizedEventListItem } from "@/lib/i18n-view";
import { HOME_EVENTS_KEYS, pickHomeText, type HomeEventsText } from "@/lib/messages/home";
import { useTodayInSeoul } from "@/lib/use-today-in-seoul";
import EventPoster from "./design/EventPoster";

// 카드가 쓰는 칸. 외국어판 행사는 번역한 칸과 함께 그 언어의 주소, 구 이름, 기간 표기를 들고 온다(i18n-view.ts). 구는 한국어 값이다.
export type HomeEvent = Pick<
  SeoulEventSummary,
  "id" | "title" | "category" | "district" | "venue" | "startDate" | "endDate" | "fee" | "isFree" | "summary" | "imageUrl"
> &
  Partial<Pick<LocalizedEventListItem, "href" | "districtLabel" | "periodText">>;

// 외국어판 행사 묶음의 글자와 기준 날짜 표기
export interface HomeEventsLocale {
  text: HomeEventsText;
  todayLabel: string;
}

const KOREAN_TEXT = pickHomeText(HOME_EVENTS_KEYS);

function formatEventPeriod(event: Pick<SeoulEventSummary, "startDate" | "endDate">) {
  if (!event.startDate && !event.endDate) return "일정 정보 없음";
  return event.endDate && event.endDate !== event.startDate
    ? event.startDate + " ~ " + event.endDate
    : event.startDate || event.endDate;
}

export default function HomeEventsSection({ events, locale }: { events: HomeEvent[]; locale?: HomeEventsLocale }) {
  const m = locale?.text ?? KOREAN_TEXT;
  const today = useTodayInSeoul();
  if (!today) {
    return <div className="rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500" role="status">{m["home.eventsLoading"]}</div>;
  }
  // 외국어판은 한국어 제목 순으로 정렬해 넘긴 번역된 행사라 날짜가 같으면 받은 순서를 지킨다.
  const featuredEvents = sortEventsForListing(filterVisibleEvents(events, today), today, { byName: !locale }).slice(0, 6);
  if (featuredEvents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
        <p className="font-semibold">{m["home.eventsEmptyTitle"]}</p>
        <p className="mt-2 text-sm text-slate-500">{fillMessage(m["home.eventsEmptyBody"], { date: locale?.todayLabel ?? today })}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {featuredEvents.map((event) => {
        const href = event.href ?? "/events/" + event.id;
        return (
          <article key={event.id} className="group min-w-0">
            <Link href={href} aria-label={formatMessage(m["home.eventDetailAria"], { title: event.title })} className="block">
              <EventPoster imageUrl={event.imageUrl} title={event.title} />
            </Link>
            <div className="px-1 pt-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-sky-700">{event.category}</span>
                <span aria-hidden="true">·</span><span>{event.districtLabel ?? event.district}</span>
                {event.isFree && <span className="ml-auto rounded-full bg-cyan-50 px-2 py-1 font-medium text-cyan-700">{m["home.free"]}</span>}
              </div>
              <h3 className="mt-2 line-clamp-2 text-base font-bold leading-7 tracking-tight">
                <Link href={href} className="hover:text-sky-700">{event.title}</Link>
              </h3>
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{event.summary}</p>
              <p className="mt-2 text-xs leading-6 text-slate-500">{event.periodText ?? formatEventPeriod(event)}</p>
              <p className="truncate text-xs leading-6 text-slate-500">{event.venue}</p>
              {!event.isFree && <p className="mt-1 line-clamp-2 text-xs leading-6 text-slate-500">{event.fee || m["home.eventFeeCheck"]}</p>}
              <Link href={href} className="section-link mt-1">{`${m["home.readMore"]} `}<span aria-hidden="true">→</span></Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
