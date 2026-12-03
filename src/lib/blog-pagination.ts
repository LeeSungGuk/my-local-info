import type { Metadata } from "next";
import { buildPageMetadata } from "./page-metadata.ts";
import { absolutePageUrl } from "./site-config.ts";

export const BLOG_POSTS_PER_PAGE = 24;
const PAGE_NUMBER_RADIUS = 2;

export type PaginationItem = { type: "page"; page: number } | { type: "gap"; key: string };

export function getBlogPageCount(postCount: number) {
  return Math.max(1, Math.ceil(postCount / BLOG_POSTS_PER_PAGE));
}

// 1페이지는 /blog/ 하나만 쓴다. /blog/page/1/은 만들지 않는다.
export function getBlogPagePath(page: number) {
  return page === 1 ? "/blog" : `/blog/page/${page}`;
}

export function getBlogPagePosts<T>(posts: T[], page: number): T[] {
  const start = (page - 1) * BLOG_POSTS_PER_PAGE;
  return posts.slice(start, start + BLOG_POSTS_PER_PAGE);
}

export function getBlogExtraPageNumbers(postCount: number) {
  return Array.from({ length: getBlogPageCount(postCount) - 1 }, (_, index) => index + 2);
}

// 처음·끝 페이지와 현재 페이지 앞뒤 두 쪽을 보이고, 사이가 비면 줄임표를 둔다.
export function getPaginationItems(currentPage: number, pageCount: number): PaginationItem[] {
  const pages = new Set([1, pageCount]);
  for (let page = currentPage - PAGE_NUMBER_RADIUS; page <= currentPage + PAGE_NUMBER_RADIUS; page += 1) {
    if (page >= 1 && page <= pageCount) pages.add(page);
  }

  const items: PaginationItem[] = [];
  let previous = 0;
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (page - previous === 2) items.push({ type: "page", page: page - 1 });
    else if (page - previous > 2) items.push({ type: "gap", key: `gap-${previous}` });
    items.push({ type: "page", page });
    previous = page;
  }
  return items;
}

const BLOG_LIST_TITLE = "서울 생활 정보 블로그";
const BLOG_LIST_DESCRIPTION = "서울에서 가볼만한 곳, 동네별 추천 코스, 취향별 서울 정보를 정리한 서울 전용 정보글을 확인하세요.";

// 목록 페이지마다 자기 주소를 canonical로 둔다. /blog/?page=2 같은 쿼리 주소는 /blog/로 모인다.
export function buildBlogListMetadata(page: number): Metadata {
  const pageLabel = page === 1 ? "" : ` ${page}페이지`;
  return {
    ...buildPageMetadata({
      title: `${BLOG_LIST_TITLE}${pageLabel}`,
      description: page === 1 ? BLOG_LIST_DESCRIPTION : `${BLOG_LIST_DESCRIPTION} (${page}페이지)`,
    }),
    alternates: { canonical: absolutePageUrl(getBlogPagePath(page)) },
  };
}
