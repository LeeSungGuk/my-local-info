import assert from "node:assert/strict";
import test from "node:test";
import {
  BENEFIT_LIST_PAGES,
  BLOG_LIST_PAGES,
  buildListPageMetadata,
  getExtraPageNumbers,
  getListPageItems,
  getListPagePath,
  getPageCount,
  getPaginationItems,
} from "./list-pagination.ts";

const labels = (current: number, count: number) =>
  getPaginationItems(current, count).map((item) => (item.type === "page" ? item.page : "…"));

test("블로그 목록은 페이지당 24편으로 나눈다", () => {
  assert.equal(BLOG_LIST_PAGES.perPage, 24);
  assert.equal(getPageCount(BLOG_LIST_PAGES, 0), 1);
  assert.equal(getPageCount(BLOG_LIST_PAGES, 24), 1);
  assert.equal(getPageCount(BLOG_LIST_PAGES, 25), 2);
  assert.equal(getPageCount(BLOG_LIST_PAGES, 224), 10);

  const posts = Array.from({ length: 50 }, (_, index) => index);
  assert.deepEqual(getListPageItems(BLOG_LIST_PAGES, posts, 1), posts.slice(0, 24));
  assert.deepEqual(getListPageItems(BLOG_LIST_PAGES, posts, 3), [48, 49]);
});

test("1페이지는 목록 주소, 나머지는 목록 주소/page/N을 쓴다", () => {
  assert.equal(getListPagePath(BLOG_LIST_PAGES, 1), "/blog");
  assert.equal(getListPagePath(BLOG_LIST_PAGES, 2), "/blog/page/2");
  assert.equal(getListPagePath(BENEFIT_LIST_PAGES, 1), "/benefits");
  assert.equal(getListPagePath(BENEFIT_LIST_PAGES, 46), "/benefits/page/46");
  assert.deepEqual(getExtraPageNumbers(BLOG_LIST_PAGES, 24), []);
  assert.deepEqual(getExtraPageNumbers(BLOG_LIST_PAGES, 73), [2, 3, 4]);
});

test("혜택 목록 페이지를 모두 합치면 모든 혜택이 한 번씩 들어간다", () => {
  const benefits = Array.from({ length: 1099 }, (_, index) => `benefit-${index}`);
  const pages = [1, ...getExtraPageNumbers(BENEFIT_LIST_PAGES, benefits.length)];
  const listed = pages.flatMap((page) => getListPageItems(BENEFIT_LIST_PAGES, benefits, page));

  assert.equal(pages.length, 46);
  assert.deepEqual(listed, benefits);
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
  const first = buildListPageMetadata(BLOG_LIST_PAGES, 1);
  assert.deepEqual(first.alternates, { canonical: "https://seoulcities.net/blog/" });
  assert.equal(first.title, "서울 생활 정보 블로그");

  const second = buildListPageMetadata(BLOG_LIST_PAGES, 2);
  assert.deepEqual(second.alternates, { canonical: "https://seoulcities.net/blog/page/2/" });
  assert.equal(second.title, "서울 생활 정보 블로그 2페이지");
  assert.notEqual(second.description, first.description);

  assert.deepEqual(buildListPageMetadata(BENEFIT_LIST_PAGES, 1).alternates, {
    canonical: "https://seoulcities.net/benefits/",
  });
  const benefitsThird = buildListPageMetadata(BENEFIT_LIST_PAGES, 3);
  assert.deepEqual(benefitsThird.alternates, { canonical: "https://seoulcities.net/benefits/page/3/" });
  assert.equal(benefitsThird.title, "서울시 지원금·혜택 3페이지");
});
