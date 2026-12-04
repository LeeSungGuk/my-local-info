import assert from "node:assert/strict";
import test from "node:test";
import type { Post } from "./posts.ts";
import { buildRelatedPostsMap, getDistrictRelatedPosts } from "./related-posts.ts";

function makePost(slug: string, overrides: Partial<Post> = {}): Post {
  return {
    slug,
    title: overrides.title ?? slug,
    date: overrides.date ?? "2026-05-01",
    updatedAt: overrides.date ?? "2026-05-01",
    summary: overrides.summary ?? "",
    category: "정보",
    tags: overrides.tags ?? [],
    content: overrides.content ?? "",
    region: "서울",
    sourceType: "정보글",
    sourceId: overrides.sourceId ?? slug,
    sourceUrl: "",
    sourceNote: "",
    coverImage: "",
    coverPngImage: "",
    coverAlt: "",
  };
}

const relatedSlugs = (posts: Post[], slug: string, count?: number) =>
  buildRelatedPostsMap(posts, count).get(slug)!.map((post) => post.slug);

test("같은 구 글을 먼저 고르고, 동네 이름도 그 구로 본다", () => {
  const posts = [
    makePost("source", { title: "성수동 소품숍 산책" }),
    makePost("latest", { title: "을지로 노포", date: "2026-06-01" }),
    makePost("same-district", { title: "성동구 카페 거리", date: "2026-04-01" }),
  ];
  assert.equal(relatedSlugs(posts, "source", 1)[0], "same-district");
});

test("공백을 넘어 이어진 글자는 구 이름으로 보지 않는다", () => {
  const posts = [
    makePost("source", { title: "중구 정동길 산책" }),
    makePost("latest", { title: "서울 노포 탐방", date: "2026-06-01" }),
    makePost("false-match", { title: "그 중 구체적인 서울 숲속 도서관", date: "2026-04-01" }),
    makePost("tag-match", { title: "서울 골목", tags: ["서울중구"], date: "2026-03-01" }),
  ];
  assert.deepEqual(relatedSlugs(posts, "source", 1), ["tag-match"]);
});

test("같은 상황 글을 고른다", () => {
  const posts = [
    makePost("source", { summary: "비 오는 날 가기 좋은 서울 실내 공간" }),
    makePost("latest", { title: "한강 자전거", date: "2026-06-01" }),
    makePost("rainy", { title: "서울 박물관 투어", date: "2026-04-01" }),
  ];
  assert.equal(relatedSlugs(posts, "source", 1)[0], "rainy");
});

test("겹치는 태그가 많은 글을 먼저 고른다", () => {
  const posts = [
    makePost("source", { tags: ["빈티지", "레코드", "을지로"] }),
    makePost("one", { tags: ["빈티지"], date: "2026-06-01" }),
    makePost("two", { tags: ["빈티지", "레코드"], date: "2026-04-01" }),
  ];
  assert.deepEqual(relatedSlugs(posts, "source", 2), ["two", "one"]);
});

test("겹치는 주제가 없으면 최신 글로 채우고 자기 자신은 넣지 않는다", () => {
  const posts = [
    makePost("source", { date: "2026-05-01" }),
    makePost("old", { date: "2026-03-01" }),
    makePost("new", { date: "2026-07-01" }),
    makePost("mid", { date: "2026-06-01" }),
  ];
  assert.deepEqual(relatedSlugs(posts, "source", 2), ["new", "mid"]);
});

test("모든 글이 다른 글의 관련 글로 한 번 이상 링크를 받는다", () => {
  const posts = Array.from({ length: 40 }, (_, index) =>
    makePost(`post-${index}`, { date: `2026-05-${String((index % 28) + 1).padStart(2, "0")}` }),
  );
  const related = buildRelatedPostsMap(posts);
  const inbound = new Map(posts.map((post) => [post.slug, 0]));

  for (const [slug, picks] of related) {
    assert.equal(picks.length, 4);
    assert.equal(new Set(picks.map((pick) => pick.slug)).size, 4);
    assert.ok(!picks.some((pick) => pick.slug === slug));
    for (const pick of picks) inbound.set(pick.slug, inbound.get(pick.slug)! + 1);
  }

  assert.ok([...inbound.values()].every((count) => count >= 1));
});

test("입력 순서가 달라도 같은 결과를 낸다", () => {
  const posts = Array.from({ length: 12 }, (_, index) =>
    makePost(`post-${index}`, { date: `2026-05-${String(index + 1).padStart(2, "0")}`, tags: [index % 2 ? "카페" : "공원"] }),
  );
  const asSlugs = (map: Map<string, Post[]>) =>
    Object.fromEntries([...map].map(([slug, picks]) => [slug, picks.map((pick) => pick.slug)]));
  assert.deepEqual(asSlugs(buildRelatedPostsMap(posts)), asSlugs(buildRelatedPostsMap([...posts].reverse())));
});

const districtSlugs = (name: string, posts: Post[]) =>
  getDistrictRelatedPosts(name, posts).map((post) => post.slug);

test("구 페이지 관련 글은 구 이름이 낱말 첫머리에 있는 글만 고른다", () => {
  const posts = [
    makePost("focus", { summary: "카페 눈치 없이 집중하기 좋은 라운지", date: "2026-06-01" }),
    makePost("spaced", { title: "그 중 구체적인 서울 산책", date: "2026-06-01" }),
    makePost("neighborhood-only", { title: "명동 야경 산책", date: "2026-06-01" }),
    makePost("body", { content: "예를 들어 중구 정동길은 걷기 좋다." }),
    makePost("glued", { content: "서울중구 문화재단 프로그램" }),
  ];

  assert.deepEqual(districtSlugs("중구", posts), ["body", "glued"]);
});

test("구 페이지 관련 글은 제목·요약·태그 언급, 본문 언급 수, 최신 순으로 고르고 3개까지 보인다", () => {
  const posts = [
    makePost("body-once-new", { content: "강서구 서울식물원", date: "2026-07-01" }),
    makePost("body-twice", { content: "강서구 서울식물원과 강서구 허준박물관", date: "2026-05-01" }),
    makePost("tag", { tags: ["강서구"], date: "2026-04-01" }),
    makePost("body-once-old", { content: "강서구 마곡", date: "2026-03-01" }),
    makePost("other", { content: "양천구 안양천", date: "2026-08-01" }),
  ];

  assert.deepEqual(districtSlugs("강서구", posts), ["tag", "body-twice", "body-once-new"]);
});

