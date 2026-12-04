import type { Post } from "./posts.ts";
import { getGuidedDistricts, SEOUL_DISTRICTS } from "./districts.ts";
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
  ...SEOUL_DISTRICTS.map(({ name }): [string, string] => [name, name]),
  ...getGuidedDistricts().flatMap((district) =>
    district.guide.nearbyAreas.map((area): [string, string] => [area, district.name]),
  ),
].map(([alias, district]) => [districtPattern(alias), district]);

function districtPattern(alias: string, flags = "") {
  return new RegExp(`(?:^|[^가-힣]|서울)${alias}`, flags);
}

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

export const DISTRICT_RELATED_POST_COUNT = 3;

// 구 페이지의 관련 글. 블로그 관련 글과 같은 낱말 첫머리 규칙으로 구 이름을 찾되 본문까지 본다.
// 여러 구를 섞은 목록형 글은 본문에서 그 구 장소를 한 줄 소개하는 경우가 많아서다.
// 제목·요약·태그에 구 이름이 있는 글을 먼저, 그다음 본문 언급이 많은 글, 최신 글 순으로 고른다.
export function getDistrictRelatedPosts(
  districtName: string,
  posts: Post[],
  count = DISTRICT_RELATED_POST_COUNT,
): Post[] {
  const pattern = districtPattern(districtName, "g");
  const countMentions = (text: string) => text.match(pattern)?.length ?? 0;

  return posts
    .map((post) => ({
      post,
      inMeta: countMentions([post.title, post.summary, ...post.tags].join(" ")) > 0,
      inBody: countMentions(post.content),
    }))
    .filter(({ inMeta, inBody }) => inMeta || inBody > 0)
    .sort(
      (a, b) =>
        Number(b.inMeta) - Number(a.inMeta) ||
        b.inBody - a.inBody ||
        b.post.date.localeCompare(a.post.date) ||
        a.post.slug.localeCompare(b.post.slug),
    )
    .slice(0, count)
    .map(({ post }) => post);
}
