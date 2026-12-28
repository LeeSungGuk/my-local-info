import type { PublicBenefitSummary } from "@/lib/public-benefits";
import type { SeoulEventSummary } from "@/lib/seoul-events";
import { isOpenOnDate } from "./event-open-days.ts";
import { filterVisibleEvents, getEndOfWeekInSeoul, getTodayInSeoul } from "./event-visibility.ts";

const INDOOR_KEYWORDS = [
  "미술관",
  "박물관",
  "도서관",
  "센터",
  "극장",
  "아트홀",
  "전시실",
  "공연장",
  "실내",
  "갤러리",
  "문화회관",
  "과학관",
  "자료실",
];

export interface HomeSummaryMetrics {
  today: string;
  weekEnd: string;
  ongoingEventsCount: number;
  closingBenefitsThisWeekCount: number;
  freeEventsCount: number;
  indoorRecommendationsCount: number;
}

export function isBenefitClosingThisWeek(
  benefit: Pick<PublicBenefitSummary, "isAlwaysOpen" | "deadlineSortKey">,
  today: string,
  weekEnd: string
) {
  if (benefit.isAlwaysOpen) {
    return false;
  }

  if (!benefit.deadlineSortKey || benefit.deadlineSortKey === "9999-12-31") {
    return false;
  }

  return benefit.deadlineSortKey >= today && benefit.deadlineSortKey <= weekEnd;
}

export function isIndoorEvent(
  event: Pick<SeoulEventSummary, "title" | "category" | "venue" | "summary">
) {
  const haystack = [event.title, event.category, event.venue, event.summary]
    .filter(Boolean)
    .join(" ");

  return INDOOR_KEYWORDS.some((keyword) => haystack.includes(keyword));
}

export function getHomeSummaryMetrics(
  events: SeoulEventSummary[],
  benefits: PublicBenefitSummary[],
  today = getTodayInSeoul()
): HomeSummaryMetrics {
  const visibleEvents = filterVisibleEvents(events, today);
  const weekEnd = getEndOfWeekInSeoul(today);

  return {
    today,
    weekEnd,
    ongoingEventsCount: events.filter((event) => isOpenOnDate(event, today)).length,
    closingBenefitsThisWeekCount: benefits.filter((benefit) =>
      isBenefitClosingThisWeek(benefit, today, weekEnd)
    ).length,
    freeEventsCount: visibleEvents.filter((event) => event.isFree).length,
    indoorRecommendationsCount: visibleEvents.filter((event) => isIndoorEvent(event)).length,
  };
}
