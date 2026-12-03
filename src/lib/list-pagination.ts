import type { Metadata } from "next";
import { buildPageMetadata } from "./page-metadata.ts";
import { absolutePageUrl } from "./site-config.ts";

export interface ListPages {
  basePath: string;
  perPage: number;
  title: string;
  description: string;
}

export const BLOG_LIST_PAGES: ListPages = {
  basePath: "/blog",
  perPage: 24,
  title: "서울 생활 정보 블로그",
  description: "서울에서 가볼만한 곳, 동네별 추천 코스, 취향별 서울 정보를 정리한 서울 전용 정보글을 확인하세요.",
};

export const BENEFIT_LIST_PAGES: ListPages = {
  basePath: "/benefits",
  perPage: 24,
  title: "서울시 지원금·혜택",
  description:
    "공공데이터포털 대한민국 공공서비스(혜택) 정보를 기준으로 서울시와 자치구, 서울 공공기관 혜택을 확인하세요.",
};

const PAGE_NUMBER_RADIUS = 2;

export type PaginationItem = { type: "page"; page: number } | { type: "gap"; key: string };

export function getPageCount(list: ListPages, itemCount: number) {
  return Math.max(1, Math.ceil(itemCount / list.perPage));
}

// 1페이지는 목록 주소 하나만 쓴다. /blog/page/1/ 같은 주소는 만들지 않는다.
export function getListPagePath(list: ListPages, page: number) {
  return page === 1 ? list.basePath : `${list.basePath}/page/${page}`;
}

export function getListPageItems<T>(list: ListPages, items: T[], page: number): T[] {
  const start = (page - 1) * list.perPage;
  return items.slice(start, start + list.perPage);
}

export function getExtraPageNumbers(list: ListPages, itemCount: number) {
  return Array.from({ length: getPageCount(list, itemCount) - 1 }, (_, index) => index + 2);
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

// 목록 페이지마다 자기 주소를 canonical로 둔다. /blog/?page=2 같은 쿼리 주소는 1페이지 주소로 모인다.
export function buildListPageMetadata(list: ListPages, page: number): Metadata {
  const pageLabel = page === 1 ? "" : ` ${page}페이지`;
  return {
    ...buildPageMetadata({
      title: `${list.title}${pageLabel}`,
      description: page === 1 ? list.description : `${list.description} (${page}페이지)`,
    }),
    alternates: { canonical: absolutePageUrl(getListPagePath(list, page)) },
  };
}
