import type { Post } from "./posts.ts";
import { SEOUL_DISTRICT_TILES } from "./district-map.ts";
import { getAllDistricts } from "./districts.ts";
import { getAllSituations } from "./situations.ts";

export const RELATED_POST_COUNT = 4;

interface PostTopics {
  post: Post;
  topics: Set<string>;
}

function normalizeKeyword(value: string) {
  return value.replace(/\s+/g, "").toLowerCase();
}

// 동네 이름은 그 구로 묶는다. 구 이름은 25개 구 전체, 동네 이름은 구별 가이드가 있는 구만 안다.
// 낱말 첫머리에서만 찾는다. 공백을 지우고 찾으면 "그 중 구체적"이 중구로, "서울 숲속"이 서울숲으로 잡힌다.
const DISTRICT_PATTERNS: ReadonlyArray<[pattern: RegExp, district: string]> = [
  ...SEOUL_DISTRICT_TILES.map(({ name }): [string, string] => [name, name]),
  ...getAllDistricts().flatMap((district) =>
    district.nearbyAreas.map((area): [string, string] => [area, district.name]),
  ),
].map(([alias, district]) => [new RegExp(`(?:^|[^가-힣]|서울)${alias}`), district]);

const SITUATIONS = getAllSituations();

// 본문은 여러 구의 장소를 함께 소개해서 주제를 흐리므로 제목·요약·태그만 본다.
function getTopics(post: Post): Set<string> {
  const rawText = [post.title, post.summary, ...post.tags].join(" ");
  const text = normalizeKeyword(rawText);
  const topics = new Set<string>();

  for (const [pattern, district] of DISTRICT_PATTERNS) {
    if (pattern.test(rawText)) topics.add(`district:${district}`);
  }

  for (const situation of SITUATIONS) {
    const matches =
      situation.relatedSourceIds.includes(post.sourceId) ||
      situation.tags.some((tag) => text.includes(normalizeKeyword(tag)));
    if (matches) topics.add(`situation:${situation.slug}`);
  }

  for (const tag of post.tags) topics.add(`tag:${normalizeKeyword(tag)}`);

  return topics;
}

function countShared(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const topic of a) if (b.has(topic)) shared += 1;
  return shared;
}

// 같은 구·상황·태그가 많이 겹치는 글을 먼저 고른다. 겹침이 같으면 지금까지 링크를 덜 받은 글,
// 그다음 최신 글을 고른다. 이 순서 때문에 어느 글도 다른 글의 관련 글에서 빠지지 않는다.
// 결과는 글 목록만으로 정해지므로 빌드마다 같다.
export function buildRelatedPostsMap(posts: Post[], count = RELATED_POST_COUNT): Map<string, Post[]> {
  const sorted = [...posts].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const entries: PostTopics[] = sorted.map((post) => ({ post, topics: getTopics(post) }));
  const inboundCount = new Map(sorted.map((post) => [post.slug, 0]));
  const related = new Map<string, Post[]>();

  for (const source of entries) {
    const picks = entries
      .filter((candidate) => candidate !== source)
      .map((candidate) => ({ candidate, shared: countShared(source.topics, candidate.topics) }))
      .sort(
        (a, b) =>
          b.shared - a.shared ||
          inboundCount.get(a.candidate.post.slug)! - inboundCount.get(b.candidate.post.slug)! ||
          b.candidate.post.date.localeCompare(a.candidate.post.date) ||
          a.candidate.post.slug.localeCompare(b.candidate.post.slug),
      )
      .slice(0, count)
      .map(({ candidate }) => candidate.post);

    for (const pick of picks) inboundCount.set(pick.slug, inboundCount.get(pick.slug)! + 1);
    related.set(source.post.slug, picks);
  }

  return related;
}
