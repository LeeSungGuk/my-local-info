// 항목별 번역 원문. 행사·혜택 카드·먹거리·블로그 글에서 외국어판 화면이 보여 줄 칸의 한국어 원문을 모은다.
// 번역 도구는 이 목록을 옮기고, 외국어판 페이지는 같은 칸을 같은 원문으로 찾아 쓴다(getSourceTranslator).
// 한 항목의 원문이 모두 번역됐을 때만 그 항목의 외국어판을 만든다. 칸 목록을 바꾸면 번역 도구와 화면이 함께 바뀐다.
// 번역 도구가 Next 없이 돌 수 있도록 데이터 파일을 직접 읽고 상대 경로로만 가져온다.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getBenefitHighlight } from "./benefit-utils.ts";
import { getBlogCardTitle } from "./blog-card-title.ts";
import { isMeaningfulFactValue } from "./detail-facts.ts";
import { applyEventFieldOverrides, applyEventTextRemovals } from "./event-overrides.ts";
import { filterVisibleEvents, getTodayInSeoul } from "./event-visibility.ts";
import { collectKoreanText } from "./i18n-sources.ts";
import { getAllPosts, type Post } from "./posts.ts";

// 행사 목록 카드와 행사 상세가 보여 주는 칸
export const EVENT_TEXT_FIELDS = [
  "title",
  "category",
  "district",
  "venue",
  "timeText",
  "target",
  "fee",
  "organizer",
  "inquiry",
  "summary",
  "description",
  "performer",
  "program",
] as const;

// 혜택 목록 카드가 보여 주는 칸. 혜택 상세는 외국어판이 없다.
// 카드의 한 줄 소개(getBenefitHighlight)는 요약을 한국어 규칙으로 다듬은 글이라 칸 대신 그 글을 원문으로 넣는다.
export const BENEFIT_CARD_TEXT_FIELDS = ["title", "field", "district", "provider", "receptionAgency", "deadlineText"] as const;

// 먹거리 장소 카드가 보여 주는 칸
export const FOOD_PLACE_TEXT_FIELDS = ["name", "category", "district", "area", "status", "roadAddress", "address", "mainMenu"] as const;

export interface TranslationItem {
  id: string;
  sources: string[];
}

export interface TranslationItemGroup {
  group: string;
  // 블로그 본문처럼 Markdown 문서인 원문
  markdown?: boolean;
  items: TranslationItem[];
}

const DATA_DIR = path.join(process.cwd(), "public", "data");

type DataRecord = Record<string, unknown>;

function readJson<T>(filePath: string): T | null {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

function readIndexItems(dataDir: string, kind: string): DataRecord[] {
  const index = readJson<{ items?: unknown }>(path.join(dataDir, kind, "index.json"));
  return Array.isArray(index?.items) ? (index.items as DataRecord[]) : [];
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function fieldSources(record: DataRecord | null | undefined, fields: readonly string[]): string[] {
  if (!record) return [];
  return collectKoreanText(fields.map((field) => record[field]));
}

function toItems(records: DataRecord[], fields: readonly string[]): TranslationItem[] {
  return records
    .map((record) => ({ id: String(record.id ?? ""), sources: unique(fieldSources(record, fields)) }))
    .filter((item) => item.id && item.sources.length > 0);
}

type OverridableEvent = Parameters<typeof applyEventFieldOverrides>[0];
type RemovableEvent = Parameters<typeof applyEventTextRemovals>[0];

// 오늘 보이는 행사만. 목록 카드(index.json), 상세(items/{id}.json), 공식 값 덮어쓰기를 반영한 상세의 원문을 함께 넣는다.
// 상세는 문장 지우기(event-overrides.ts)를 먼저 한다. 지운 문장은 화면에 없으므로 번역하지 않는다.
export function eventTranslationItems(dataDir = DATA_DIR, today = getTodayInSeoul()): TranslationItem[] {
  const summaries = readIndexItems(dataDir, "events") as Array<DataRecord & { startDate: string; endDate: string }>;
  return filterVisibleEvents(summaries, today)
    .map((summary) => {
      const id = String(summary.id ?? "");
      const collected = readJson<DataRecord>(path.join(dataDir, "events", "items", `${id}.json`));
      const detail = collected ? (applyEventTextRemovals(collected as unknown as RemovableEvent) as unknown as DataRecord) : null;
      const overridden = detail ? (applyEventFieldOverrides(detail as unknown as OverridableEvent) as unknown as DataRecord) : null;
      return {
        id,
        sources: unique([summary, detail, overridden].flatMap((record) => fieldSources(record, EVENT_TEXT_FIELDS))),
      };
    })
    .filter((item) => item.id && item.sources.length > 0);
}

type HighlightSource = Parameters<typeof getBenefitHighlight>[0];

// 혜택 카드가 보여 주는 한 줄 소개. 요약 칸이 없거나 비면 빈 글이다.
export function benefitCardHighlight(record: DataRecord): string {
  return getBenefitHighlight({
    summary: typeof record.summary === "string" ? record.summary : "",
    supportSummary: typeof record.supportSummary === "string" ? record.supportSummary : "",
  } satisfies HighlightSource);
}

// 혜택 카드에 실제로 보이는 칸. 상시 신청 혜택은 마감 글 대신 "상시신청" 문구를, 접수 기관이 "정보 없음" 같은 값이면 칸을 숨긴다.
// 외국어 혜택 목록(i18n-view.ts localizeBenefitListItem)과 쪽 수가 이 칸만 번역됐는지 본다.
export function shownBenefitCardFields(record: { isAlwaysOpen?: unknown; receptionAgency?: unknown }) {
  return BENEFIT_CARD_TEXT_FIELDS.filter((field) => {
    if (field === "deadlineText") return record.isAlwaysOpen !== true;
    if (field === "receptionAgency") {
      return isMeaningfulFactValue(typeof record.receptionAgency === "string" ? record.receptionAgency : "");
    }
    return true;
  });
}

// shownOnly면 카드에 실제로 보이는 칸만 모은다. 번역할 원문은 모든 칸이다.
function benefitCardItems(dataDir: string, shownOnly = false): TranslationItem[] {
  return readIndexItems(dataDir, "benefits").map((record) => {
    const fields = shownOnly ? shownBenefitCardFields(record) : BENEFIT_CARD_TEXT_FIELDS;
    return {
      id: String(record.id ?? ""),
      sources: unique([...fieldSources(record, fields), ...collectKoreanText(benefitCardHighlight(record))]),
    };
  });
}

export function benefitCardTranslationItems(dataDir = DATA_DIR): TranslationItem[] {
  return benefitCardItems(dataDir).filter((item) => item.id && item.sources.length > 0);
}

// 혜택마다 카드에 보이는 원문. 한글이 없는 혜택도 빈 목록으로 넣는다(외국어 목록에 그대로 보인다).
export function benefitCardSourcesById(dataDir = DATA_DIR): Map<string, string[]> {
  return new Map(benefitCardItems(dataDir, true).map((item) => [item.id, item.sources]));
}

// 오늘 보이는 행사마다 원문. 외국어판 행사 상세는 이 원문이 모두 번역된 행사만 만든다.
export function eventSourcesById(dataDir = DATA_DIR, today = getTodayInSeoul()): Map<string, string[]> {
  return new Map(eventTranslationItems(dataDir, today).map((item) => [item.id, item.sources]));
}

// 행사 목록 카드에 보이는 칸(i18n-view.ts localizeEventListItem). 무료 행사는 요금 대신 "무료" 글자를 보여 준다.
export const EVENT_CARD_TEXT_FIELDS = ["title", "category", "district", "venue", "summary", "fee"] as const;

export function shownEventCardFields(record: { isFree?: unknown }) {
  return record.isFree === true ? EVENT_CARD_TEXT_FIELDS.filter((field) => field !== "fee") : EVENT_CARD_TEXT_FIELDS;
}

// 오늘 보이는 행사마다 목록 카드에 보이는 원문. 외국어 행사 목록은 이 원문이 모두 번역된 행사가 하나라도 있을 때만 만든다.
export function eventCardSourcesById(dataDir = DATA_DIR, today = getTodayInSeoul()): Map<string, string[]> {
  const summaries = readIndexItems(dataDir, "events") as Array<DataRecord & { startDate: string; endDate: string }>;
  return new Map(
    filterVisibleEvents(summaries, today).map((summary) => [
      String(summary.id ?? ""),
      unique(fieldSources(summary, shownEventCardFields({ isFree: summary.isFree }))),
    ]),
  );
}

// 먹거리 장소 카드에 실제로 보이는 칸. 주소는 도로명 주소가 있으면 그것만, 없으면 지번 주소를 보인다. 대표 메뉴는 카드에 없다.
export function shownFoodPlaceFields(record: { roadAddress?: unknown }) {
  const hiddenAddress = record.roadAddress ? "address" : "roadAddress";
  return FOOD_PLACE_TEXT_FIELDS.filter((field) => field !== "mainMenu" && field !== hiddenAddress);
}

// 먹거리 안내의 수집 주기("매일 오전 7시 30분"). 외국어판은 번역이 있을 때만 수집일 뒤에 붙인다.
export function foodSourceSchedule(dataDir = DATA_DIR): string {
  const index = readJson<{ source?: { syncSchedule?: unknown } }>(path.join(dataDir, "food", "index.json"));
  return typeof index?.source?.syncSchedule === "string" ? index.source.syncSchedule : "";
}

export function foodPlaceTranslationItems(dataDir = DATA_DIR): TranslationItem[] {
  const schedule = collectKoreanText(foodSourceSchedule(dataDir));
  return [
    ...toItems(readIndexItems(dataDir, "food"), FOOD_PLACE_TEXT_FIELDS),
    ...(schedule.length > 0 ? [{ id: "source", sources: schedule }] : []),
  ];
}

// 블로그 카드·글 머리(제목, 카드 제목, 요약, 분류, 태그, 커버 설명, 출처 메모)
export function postMetaSources(post: Post): string[] {
  return unique(
    collectKoreanText([post.title, getBlogCardTitle(post), post.summary, post.category, post.tags, post.coverAlt, post.sourceNote]),
  );
}

// 블로그 목록 카드에 보이는 원문(카드 제목, 요약, 분류, 태그). 외국어 블로그 목록은 이 원문이 모두 번역된 글만 보여 준다.
export function postCardSources(post: Post): string[] {
  return unique(collectKoreanText([getBlogCardTitle(post), post.summary, post.category, post.tags]));
}

// 글 페이지에 보이는 원문: 제목, 요약, 분류, 태그, 표지 그림 설명, 원문 링크가 없을 때의 출처 메모, 본문.
// 외국어 글 페이지는 이 원문이 모두 번역된 글만 만든다(i18n-pages.ts).
export function postPageSources(post: Post): string[] {
  return unique(
    collectKoreanText([
      post.title,
      post.summary,
      post.category,
      post.tags,
      post.coverImage ? post.coverAlt : "",
      post.sourceUrl ? "" : post.sourceNote,
      post.content,
    ]),
  );
}

export function postMetaTranslationItems(posts: readonly Post[] = getAllPosts()): TranslationItem[] {
  return posts.map((post) => ({ id: post.slug, sources: postMetaSources(post) })).filter((item) => item.sources.length > 0);
}

// 글 본문은 Markdown 문서 하나를 통째로 옮긴다. 원문은 posts.ts가 읽은 본문 그대로다.
export function postBodyTranslationItems(posts: readonly Post[] = getAllPosts()): TranslationItem[] {
  return posts
    .map((post) => ({ id: post.slug, sources: collectKoreanText([post.content]) }))
    .filter((item) => item.sources.length > 0);
}

export interface ItemSourceOptions {
  dataDir?: string;
  today?: string;
  posts?: readonly Post[];
}

// 번역 순서대로: 행사, 혜택 카드, 먹거리, 블로그 글 머리, 블로그 본문
export function getItemTranslationGroups(options: ItemSourceOptions = {}): TranslationItemGroup[] {
  const dataDir = options.dataDir ?? DATA_DIR;
  const posts = options.posts ?? getAllPosts();
  return [
    { group: "events", items: eventTranslationItems(dataDir, options.today ?? getTodayInSeoul()) },
    { group: "benefit-cards", items: benefitCardTranslationItems(dataDir) },
    { group: "food-places", items: foodPlaceTranslationItems(dataDir) },
    { group: "blog-meta", items: postMetaTranslationItems(posts) },
    { group: "blog-body", markdown: true, items: postBodyTranslationItems(posts) },
  ];
}
