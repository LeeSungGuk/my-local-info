import { isVisibleEvent } from "./event-visibility.ts";
import type { Post } from "./posts.ts";
import {
  formatHubPeriod,
  getSeasonHubCopy,
  getSeasonHubPath,
  getSeasonHubStatus,
  hasHubDates,
  type HubComparison,
  type SeasonHub,
} from "./season-hubs.ts";
import type { SeoulEventDetail } from "./seoul-events.ts";
import { absolutePageUrl, SITE_NAME } from "./site-config.ts";

export type RssItemKind = "season" | "post" | "event";

export interface RssItem {
  kind: RssItemKind;
  title: string;
  link: string;
  description: string;
  // 한국시간 날짜(YYYY-MM-DD). pubDate는 그날 00:00 +0900이다.
  publishedOn: string;
}

// 네이버 RSS 안내에 항목 수 기준이 없어 합계 50개 안팎으로 둔다.
// 공공데이터 값 위주인 행사 상세는 적게, 글은 많이 담는다.
export const RSS_ITEM_LIMITS: Record<RssItemKind, number> = {
  season: 10,
  post: 30,
  event: 10,
};

const KIND_ORDER: readonly RssItemKind[] = ["season", "post", "event"];

export type RssPost = Pick<Post, "slug" | "title" | "date" | "content">;
export type RssEvent = Pick<
  SeoulEventDetail,
  "id" | "title" | "summary" | "startDate" | "endDate" | "timeText" | "venue" | "fee" | "target" | "description" | "registeredAt"
>;
export type RssSeasonHub = Pick<
  SeasonHub,
  "slug" | "name" | "title" | "period" | "place" | "description" | "intro" | "facts" | "spots" | "comparison" | "checkedAt"
>;

interface RssSources {
  posts: readonly RssPost[];
  events: readonly RssEvent[];
  hubs: readonly RssSeasonHub[];
  today: string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function joinLines(lines: Array<string | undefined>) {
  return lines
    .map((line) => line?.trim())
    .filter(Boolean)
    .join("\n");
}

// 글 본문은 제목·목록·굵게·링크 정도만 쓴다. 기호를 빼고 문단 구분은 남긴다.
export function markdownToText(markdown: string) {
  return markdown
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*-{3,}\s*$/gm, "")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function postToItem(post: RssPost): RssItem {
  return {
    kind: "post",
    title: post.title,
    link: absolutePageUrl(`/blog/${post.slug}`),
    description: markdownToText(post.content),
    publishedOn: post.date,
  };
}

function eventToItem(event: RssEvent): RssItem {
  const period = event.endDate && event.endDate !== event.startDate ? `${event.startDate} ~ ${event.endDate}` : event.startDate;

  return {
    kind: "event",
    title: event.title,
    link: absolutePageUrl(`/events/${event.id}`),
    description: joinLines([
      event.summary,
      period && `일정: ${period}`,
      event.timeText && `시간: ${event.timeText}`,
      event.venue && `장소: ${event.venue}`,
      event.fee && `요금: ${event.fee.trim()}`,
      event.target && `대상: ${event.target}`,
      event.description,
    ]),
    publishedOn: event.registeredAt,
  };
}

// 비교 표: 두 칸 표는 "{행}: 2027 {값} / 지난해(2026) {값}", 한 칸 표는 "{행}: {값} ({연도} {자료})"
function comparisonLines(comparison: HubComparison): Array<string | undefined> {
  return comparison.tables.flatMap((table) => [
    ...(table.kind === "compare"
      ? table.rows.map(
          ({ label, current, previous }) => `${label}: ${comparison.currentLabel} ${current} / ${comparison.previousLabel} ${previous}`,
        )
      : table.rows.map(({ label, text, basis }) => {
          const basisNote = basis ? ` (${[table.basisLabel, basis].filter(Boolean).join(" ")})` : "";
          return `${label}: ${text}${basisNote}`;
        })),
    table.footnote?.text,
  ]);
}

function seasonHubToItem(hub: RssSeasonHub, today: string): RssItem {
  const copy = getSeasonHubCopy(hub, getSeasonHubStatus(hub, today));
  const { period } = hub;

  return {
    kind: "season",
    title: hub.title,
    link: absolutePageUrl(getSeasonHubPath(hub)),
    description: joinLines([
      copy.description,
      copy.notice,
      // 확정 전 기간은 화면처럼 날짜 옆에 메모를 붙인다. 확정 기간과 일정 발표 전은 안내 문장이 이미 기간을 말한다.
      hasHubDates(period) && !period.confirmed ? `일정: ${formatHubPeriod(period)} (${period.memo})` : undefined,
      ...copy.intro.map(({ text }) => text),
      ...hub.facts.flatMap(({ label, text, details = [] }) => [{ label, text }, ...details].map((row) => `${row.label}: ${row.text}`)),
      ...(copy.comparison ? comparisonLines(copy.comparison) : []),
      ...copy.spots.map(({ name, text }) => `${name}: ${text}`),
      hub.spots?.footnote?.text,
    ]),
    publishedOn: hub.checkedAt,
  };
}

function newestFirst(a: RssItem, b: RssItem) {
  return (
    b.publishedOn.localeCompare(a.publishedOn) ||
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
    a.link.localeCompare(b.link)
  );
}

// 끝난 행사와 끝난 시즌 허브는 넣지 않는다. 종류마다 최근 항목을 정해진 수만큼 고른 뒤 날짜순으로 섞는다.
export function collectRssItems(
  { posts, events, hubs, today }: RssSources,
  limits: Record<RssItemKind, number> = RSS_ITEM_LIMITS,
): RssItem[] {
  const candidates: Record<RssItemKind, RssItem[]> = {
    season: hubs.filter((hub) => getSeasonHubStatus(hub, today) !== "ended").map((hub) => seasonHubToItem(hub, today)),
    post: posts.map(postToItem),
    event: events.filter((event) => isVisibleEvent(event, today)).map(eventToItem),
  };

  return KIND_ORDER.flatMap((kind) =>
    candidates[kind]
      .filter((item) => DATE_PATTERN.test(item.publishedOn))
      .sort(newestFirst)
      .slice(0, limits[kind]),
  ).sort(newestFirst);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function formatRssDate(instant: Date) {
  const kst = new Date(instant.getTime() + KST_OFFSET_MS);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${WEEKDAYS[kst.getUTCDay()]}, ${pad(kst.getUTCDate())} ${MONTHS[kst.getUTCMonth()]} ${kst.getUTCFullYear()} ${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}:${pad(kst.getUTCSeconds())} +0900`;
}

export function formatRssDay(date: string) {
  return formatRssDate(new Date(`${date}T00:00:00+09:00`));
}

// 공공데이터·글 본문에 섞일 수 있는 XML 금지 제어 문자를 지우고 특수 문자를 이스케이프한다.
export function escapeXml(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const RSS_CHANNEL = {
  title: SITE_NAME,
  link: absolutePageUrl("/"),
  description: "서울 시즌 축제 안내, 서울 생활 정보글, 새로 등록된 서울 행사를 모았습니다.",
};

export function buildRssXml(items: readonly RssItem[], builtAt: Date) {
  const tag = (name: string, value: string) => `<${name}>${escapeXml(value)}</${name}>`;
  const itemXml = items.map((item) =>
    [
      "<item>",
      tag("title", item.title),
      tag("link", item.link),
      tag("description", item.description),
      tag("pubDate", formatRssDay(item.publishedOn)),
      tag("guid", item.link),
      "</item>",
    ].join(""),
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    "<channel>",
    tag("title", RSS_CHANNEL.title),
    tag("link", RSS_CHANNEL.link),
    tag("description", RSS_CHANNEL.description),
    tag("language", "ko"),
    tag("lastBuildDate", formatRssDate(builtAt)),
    ...itemXml,
    "</channel>",
    "</rss>",
    "",
  ].join("\n");
}
