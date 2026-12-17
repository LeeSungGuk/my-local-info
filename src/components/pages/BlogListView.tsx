import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import ListPagination from "@/components/ListPagination";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata, withLanguageAlternates } from "@/lib/i18n-pages";
import { getLocaleView, localizePostCards } from "@/lib/i18n-view";
import {
  BLOG_LIST_PAGES,
  buildListPageMetadata,
  getListPageItems,
  getListPagePath,
  getPageCount,
} from "@/lib/list-pagination";
import { getAllPosts } from "@/lib/posts";

// "/blog/" → 1, "/blog/page/3/" → 3
function pageFromPath(koreanPath: string) {
  const match = /\/page\/(\d+)\/?$/.exec(koreanPath);
  return match ? Number(match[1]) : 1;
}

// 쪽마다 자기 주소가 canonical이다. 외국어판은 그 언어의 쪽 주소("./")다.
export function buildBlogListMetadata(localeCode: string, koreanPath: string): Metadata {
  const page = pageFromPath(koreanPath);
  const { isKorean, t } = getLocaleView(localeCode);

  if (isKorean) {
    return withLanguageAlternates(buildListPageMetadata(BLOG_LIST_PAGES, page), koreanPath);
  }

  const title = t("blog.metaTitle");
  const description = t("blog.metaDescription");
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: page === 1 ? title : formatMessage(t("list.metaPageTitle"), { title, page }),
    description: page === 1 ? description : formatMessage(t("list.metaPageDescription"), { description, page }),
  });
}

// 블로그 목록(/blog/, /blog/page/{n}/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 카드에 보이는 글(카드 제목, 요약, 분류, 태그)이 번역된 글만 24개씩 나눠 보여 준다.
export default function BlogListView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const currentPage = pageFromPath(koreanPath);
  const posts = localizePostCards(localeCode, getAllPosts());
  const totalCount = posts.length;
  const pageCount = getPageCount(BLOG_LIST_PAGES, totalCount);
  const pagePosts = getListPageItems(BLOG_LIST_PAGES, posts, currentPage);

  return (
    <div className="site-page min-h-screen pb-20">
      <header className="page-intro">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <h1 className="mt-5 font-extrabold text-slate-950">{t("blog.heading")}</h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-500">{t("blog.intro")}</p>
          {L.isKorean ? (
            <p className="mt-6 text-xs text-slate-500">
              서울 생활 정보 블로그 · {totalCount.toLocaleString("ko-KR")}개의 이야기
              {pageCount > 1 ? ` · ${currentPage}/${pageCount}페이지` : null}
            </p>
          ) : (
            <p className="mt-6 text-xs text-slate-500">
              {[
                formatMessage(t("blog.countLine"), { count: totalCount.toLocaleString(L.langTag) }),
                ...(pageCount > 1 ? [formatMessage(t("blog.pageOf"), { page: currentPage, pageCount })] : []),
              ].join(" · ")}
            </p>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
            <p className="font-semibold">{t("blog.emptyTitle")}</p>
            <p className="mt-3 text-sm text-slate-500">{t("blog.emptyBody")}</p>
          </div>
        ) : (
          <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {pagePosts.map((post) => (
              <article key={post.slug} className="group min-w-0">
                <Link href={L.href("/blog/" + post.slug)} className="block">
                  {post.coverImage ? (
                    <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
                      <Image src={post.coverImage} alt="" fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    </div>
                  ) : (
                    <div aria-hidden="true" className="aspect-[16/10] rounded-xl bg-slate-100" />
                  )}
                  <div className="px-1 pt-5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-sky-700">{post.category}</span>
                      <time {...(L.isKorean ? {} : { dateTime: post.date })} className="text-slate-500">
                        {formatLocaleDate(localeCode, post.date)}
                      </time>
                    </div>
                    <h2 className="blog-card-title mt-3 transition-colors group-hover:text-sky-700">{post.cardTitle}</h2>
                    <p className="mt-3 line-clamp-2 text-sm leading-7 text-slate-500">{post.summary}</p>
                    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">{post.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
                    <span className="section-link mt-3">{`${t("blog.readMore")} `}<span aria-hidden="true">→</span></span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}
        {pageCount > 1 ? (
          L.isKorean ? (
            <ListPagination list={BLOG_LIST_PAGES} currentPage={currentPage} pageCount={pageCount} label={t("blog.paginationLabel")} />
          ) : (
            <ListPagination
              list={BLOG_LIST_PAGES}
              currentPage={currentPage}
              pageCount={pageCount}
              label={t("blog.paginationLabel")}
              text={{ prev: t("list.prev"), next: t("list.next"), pageLabel: t("list.pageLabel") }}
              pageHref={(page) => L.href(getListPagePath(BLOG_LIST_PAGES, page))}
            />
          )
        ) : null}
      </div>
    </div>
  );
}
