import type { District } from "./districts.ts";
import type { FoodDistrictOverview } from "./food.ts";
import type { PublicBenefitSummary } from "./public-benefits.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";
import { filterVisibleEvents, sortEventsForListing } from "./event-visibility.ts";

export type DistrictMapMetric = "benefits" | "events" | "free";
export type MetricStep = 0 | 1 | 2 | 3 | 4;

type StepLowerBounds = readonly [0, number, number, number, number];

export const DISTRICT_MAP_METRICS: Record<DistrictMapMetric, { label: string; lowerBounds: StepLowerBounds }> = {
  benefits: { label: "혜택", lowerBounds: [0, 25, 35, 45, 60] },
  events: { label: "행사", lowerBounds: [0, 1, 3, 5, 8] },
  free: { label: "무료 행사", lowerBounds: [0, 1, 2, 4, 6] },
};

export function getMetricStep(metric: DistrictMapMetric, value: number): MetricStep {
  const bounds = DISTRICT_MAP_METRICS[metric].lowerBounds;
  let step: MetricStep = 0;

  bounds.forEach((bound, index) => {
    if (value >= bound) {
      step = index as MetricStep;
    }
  });

  return step;
}

export function getMetricLegend(metric: DistrictMapMetric): string[] {
  const bounds = DISTRICT_MAP_METRICS[metric].lowerBounds;

  return bounds.map((bound, index) => {
    const next = bounds[index + 1];

    if (next === undefined) {
      return `${bound}+`;
    }

    return next - 1 === bound ? `${bound}` : `${bound}–${next - 1}`;
  });
}

export interface DistrictMapEntry {
  name: string;
  slug: string;
  row: number;
  col: number;
  hasGuide: boolean;
  benefitCount: number;
  food: { href: string; isExternal: boolean; placeCount: number };
}

export function buildDistrictMapEntries({
  districts,
  benefits,
  foodOverviews,
}: {
  districts: readonly District[];
  benefits: Pick<PublicBenefitSummary, "district">[];
  foodOverviews: Pick<FoodDistrictOverview, "name" | "href" | "linkType" | "placeCount">[];
}): DistrictMapEntry[] {
  const foodByName = new Map(foodOverviews.map((overview) => [overview.name, overview]));
  const benefitCounts = new Map<string, number>();

  for (const benefit of benefits) {
    benefitCounts.set(benefit.district, (benefitCounts.get(benefit.district) ?? 0) + 1);
  }

  const tileOrder = [...districts].sort((a, b) => a.row - b.row || a.col - b.col);

  return tileOrder.map((district) => {
    const food = foodByName.get(district.name);

    if (!food) {
      throw new Error(`먹거리 개요에 ${district.name} 항목이 없습니다.`);
    }

    return {
      name: district.name,
      slug: district.slug,
      row: district.row,
      col: district.col,
      hasGuide: district.guide !== undefined,
      benefitCount: benefitCounts.get(district.name) ?? 0,
      food: { href: food.href, isExternal: food.linkType === "map", placeCount: food.placeCount },
    };
  });
}

// 구 지도 타일의 짧은 이름("강남구" → "강남"). 중구는 "중"만 남지 않도록 그대로 둔다.
export function shortDistrictName(name: string) {
  return name === "중구" ? name : name.replace(/구$/, "");
}

const SOFT_HYPHEN = "\u00AD";
const TWO_LETTER_ONSETS = new Set(["ch", "kk", "tt", "pp", "ss", "jj"]);
const isRomanVowel = (letter: string) => "aeiouwy".includes(letter);

// 로마자 구 이름(Yeongdeungpo)은 390px 지도 칸에 한 줄로 들어가지 않는다.
// 음절 경계에 보이지 않는 줄바꿈 자리(soft hyphen)를 넣어 Yeong-/deungpo처럼 끊기게 한다.
// 자음 묶음의 마지막 자음(ch·kk 등은 두 글자)을 다음 음절 첫소리로 본다.
function hyphenateRomanizedWord(word: string) {
  const lower = word.toLowerCase();
  const cuts: number[] = [];
  let index = 0;
  while (index < lower.length && !isRomanVowel(lower[index])) index += 1;
  while (index < lower.length) {
    while (index < lower.length && isRomanVowel(lower[index])) index += 1;
    const clusterStart = index;
    while (index < lower.length && !isRomanVowel(lower[index])) index += 1;
    if (index >= lower.length) break;
    const onsetLength = index - clusterStart >= 2 && TWO_LETTER_ONSETS.has(lower.slice(index - 2, index)) ? 2 : 1;
    const cut = index - onsetLength;
    if (cut >= 2 && lower.length - cut >= 2) cuts.push(cut);
  }
  let result = "";
  let previous = 0;
  for (const cut of cuts) {
    result += word.slice(previous, cut) + SOFT_HYPHEN;
    previous = cut;
  }
  return result + word.slice(previous);
}

// 띄어 쓴 영어 이름(Jung District)은 단어 사이에서 줄이 바뀌므로 그대로 둔다.
export function hyphenateRomanizedName(name: string) {
  return /^[A-Za-z]+(?:-[A-Za-z]+)*$/.test(name) ? name.replace(/[A-Za-z]+/g, hyphenateRomanizedWord) : name;
}

export type DistrictMapEvent = Pick<
  SeoulEventSummary,
  "id" | "title" | "district" | "venue" | "startDate" | "endDate" | "isFree"
>;

export interface DistrictEventSummary {
  visibleCount: number;
  ongoingCount: number;
  freeCount: number;
  featured: (DistrictMapEvent & { isOngoing: boolean })[];
}

const FEATURED_EVENT_LIMIT = 3;

// byName을 끄면 날짜가 같은 행사는 받은 순서대로 고른다(외국어판, sortEventsForListing).
export function summarizeEventsByDistrict(
  events: DistrictMapEvent[],
  today: string,
  { byName = true }: { byName?: boolean } = {},
): Map<string, DistrictEventSummary> {
  const summaries = new Map<string, DistrictEventSummary>();

  for (const event of sortEventsForListing(filterVisibleEvents(events, today), today, { byName })) {
    const summary = summaries.get(event.district) ?? { visibleCount: 0, ongoingCount: 0, freeCount: 0, featured: [] };
    // 볼 수 있는 행사는 이미 끝나지 않았으므로, 시작일만 확인하면 진행 중 여부가 된다
    const isOngoing = (event.startDate || event.endDate) <= today;

    summary.visibleCount += 1;
    summary.ongoingCount += isOngoing ? 1 : 0;
    summary.freeCount += event.isFree ? 1 : 0;
    summary.featured.push({ ...event, isOngoing });
    summaries.set(event.district, summary);
  }

  for (const summary of summaries.values()) {
    summary.featured = [
      ...summary.featured.filter((event) => event.isOngoing),
      ...summary.featured.filter((event) => !event.isOngoing),
    ].slice(0, FEATURED_EVENT_LIMIT);
  }

  return summaries;
}

export const SEOUL_WIDE_DISTRICT = "서울특별시";

// 구 페이지·홈 지도·목록 필터가 같은 수를 내도록, 글자 포함이 아니라 구 이름 일치로 고른다
export function filterByDistrict<T extends { district: string }>(items: T[], districtName: string) {
  return items.filter((item) => item.district === districtName);
}

export function isSeoulWideBenefit(benefit: Pick<PublicBenefitSummary, "district">) {
  return benefit.district === SEOUL_WIDE_DISTRICT;
}

export interface DistrictLinks {
  page: string;
  events: string | null;
  benefits: string;
  food: { href: string; isExternal: boolean };
}

export function getDistrictLinks(entry: DistrictMapEntry, visibleEventCount: number): DistrictLinks {
  const district = encodeURIComponent(entry.name);

  return {
    page: `/districts/${entry.slug}`,
    events: visibleEventCount > 0 ? `/events?district=${district}` : null,
    benefits: `/benefits?district=${district}`,
    food: { href: entry.food.href, isExternal: entry.food.isExternal },
  };
}

export interface TileClick {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

// 타일은 구 페이지 링크지만, 그냥 누르면 이동 대신 패널에서 그 구를 고른다. 새 탭·새 창으로 여는 클릭은 링크대로 이동한다.
export function selectsTileInsteadOfNavigating(click: TileClick) {
  return click.button === 0 && !click.metaKey && !click.ctrlKey && !click.shiftKey && !click.altKey;
}
