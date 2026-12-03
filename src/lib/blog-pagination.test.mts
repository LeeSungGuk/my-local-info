import assert from "node:assert/strict";
import test from "node:test";
import {
  BLOG_POSTS_PER_PAGE,
  buildBlogListMetadata,
  getBlogExtraPageNumbers,
  getBlogPageCount,
  getBlogPagePath,
  getBlogPagePosts,
  getPaginationItems,
} from "./blog-pagination.ts";

const labels = (current: number, count: number) =>
  getPaginationItems(current, count).map((item) => (item.type === "page" ? item.page : "…"));

test("페이지당 24편으로 나눈다", () => {
  assert.equal(BLOG_POSTS_PER_PAGE, 24);
  assert.equal(getBlogPageCount(0), 1);
  assert.equal(getBlogPageCount(24), 1);
  assert.equal(getBlogPageCount(25), 2);
  assert.equal(getBlogPageCount(224), 10);

  const posts = Array.from({ length: 50 }, (_, index) => index);
  assert.deepEqual(getBlogPagePosts(posts, 1), posts.slice(0, 24));
  assert.deepEqual(getBlogPagePosts(posts, 3), [48, 49]);
});

test("1페이지는 /blog, 나머지는 /blog/page/N 주소를 쓴다", () => {
  assert.equal(getBlogPagePath(1), "/blog");
  assert.equal(getBlogPagePath(2), "/blog/page/2");
  assert.deepEqual(getBlogExtraPageNumbers(24), []);
  assert.deepEqual(getBlogExtraPageNumbers(73), [2, 3, 4]);
});

test("페이지 번호는 처음·끝과 현재 앞뒤 두 쪽을 보이고 사이를 줄인다", () => {
  assert.deepEqual(labels(1, 1), [1]);
  assert.deepEqual(labels(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(labels(1, 10), [1, 2, 3, "…", 10]);
  assert.deepEqual(labels(5, 10), [1, 2, 3, 4, 5, 6, 7, "…", 10]);
  assert.deepEqual(labels(6, 12), [1, "…", 4, 5, 6, 7, 8, "…", 12]);
  assert.deepEqual(labels(10, 10), [1, "…", 8, 9, 10]);
});

test("목록 페이지마다 자기 주소를 canonical로 두고 제목에 페이지를 밝힌다", () => {
  const first = buildBlogListMetadata(1);
  assert.deepEqual(first.alternates, { canonical: "https://seoulcities.net/blog/" });
  assert.equal(first.title, "서울 생활 정보 블로그");

  const second = buildBlogListMetadata(2);
  assert.deepEqual(second.alternates, { canonical: "https://seoulcities.net/blog/page/2/" });
  assert.equal(second.title, "서울 생활 정보 블로그 2페이지");
  assert.notEqual(second.description, first.description);
});
