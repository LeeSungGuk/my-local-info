import type { Metadata } from "next";
import AdBanner from "@/components/AdBanner";
import Image from "next/image";
import Link from "@/components/SiteLink";
import { getPostBySlug, getAllPosts, type Post } from "@/lib/posts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { notFound } from "next/navigation";
import { buildBreadcrumbList, serializeJsonLd, SITE_ORGANIZATION } from "@/lib/json-ld";
import { absolutePageUrl, SITE_URL } from "@/lib/site-config";
import { BLOG_COVER_PNG_SIZE } from "@/lib/blog-cover-url";
import { remarkBodyHeadings } from "@/lib/markdown-headings";
import { buildRelatedPostsMap } from "@/lib/related-posts";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { fillMessage, formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, localizeFields, localizePostCards, RELATED_POST_CARD_FIELDS } from "@/lib/i18n-view";

const blogAdSlot = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BLOG?.trim() ?? "";

// 글 페이지에 보이는 칸. 외국어판은 이 칸이 모두 번역된 글만 만든다(i18n-items.ts postPageSources).
const POST_PAGE_FIELDS = ["title", "summary", "category", "tags", "coverAlt", "sourceNote", "content"] as const;

function getSourceHostLabel(url: string) {
  if (!url) {
    return "";
  }

  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function slugFromPath(koreanPath: string) {
  return koreanPath.split("/").filter(Boolean).at(-1) ?? "";
}

// 보이지 않는 칸(표지 그림이 없을 때의 그림 설명, 원문 링크가 있을 때의 출처 메모)은 번역이 없어도 된다.
function shownPostFields(post: Post) {
  return POST_PAGE_FIELDS.filter(
    (field) => (field !== "coverAlt" || Boolean(post.coverImage)) && (field !== "sourceNote" || !post.sourceUrl),
  );
}

// 이 언어로 바꾼 글. 한국어는 글 그대로다.
function localizePost(localeCode: string, post: Post) {
  return localizeFields(localeCode, post, shownPostFields(post));
}

export async function buildPostMetadata(localeCode: string, koreanPath: string): Promise<Metadata> {
  const post = getPostBySlug(slugFromPath(koreanPath));
  const localized = post && localizePost(localeCode, post);

  if (!post || !localized) {
    return {};
  }

  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: localized.title,
    description: localized.summary,
    type: "article",
    ...(post.coverPngImage
      ? { image: { url: post.coverPngImage, ...BLOG_COVER_PNG_SIZE, alt: localized.coverAlt || localized.title } }
      : {}),
  });
}

// 블로그 글(/blog/{slug}/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 본문(Markdown 통째)과 글 머리가 번역된 글만 만들고(i18n-pages.ts), 관련 글은 카드가 번역된 글만 보여 준다.
export default function PostView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const L = getLocaleView(localeCode);
  const { t } = L;
  const source = getPostBySlug(slugFromPath(koreanPath));
  const post = source && localizePost(localeCode, source);

  if (!source || !post) {
    notFound();
  }

  const relatedPosts = localizePostCards(
    localeCode,
    buildRelatedPostsMap(getAllPosts()).get(post.slug) ?? [],
    RELATED_POST_CARD_FIELDS,
  );
  const hasSourceLink = Boolean(post.sourceUrl);
  const sourceHostLabel = getSourceHostLabel(post.sourceUrl);
  const postPath = `/blog/${post.slug}`;
  const postHref = L.href(postPath);
  const blogStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: post.title,
        datePublished: post.date,
        dateModified: post.updatedAt,
        description: post.summary,
        ...(post.coverPngImage ? { image: [`${SITE_URL}${post.coverPngImage}`] } : {}),
        author: SITE_ORGANIZATION,
        publisher: SITE_ORGANIZATION,
        url: absolutePageUrl(postHref),
        mainEntityOfPage: absolutePageUrl(postHref),
        ...(L.isKorean ? {} : { inLanguage: L.langTag }),
      },
      buildBreadcrumbList([
        { name: t("nav.home"), path: L.href("/") },
        { name: t("nav.blog"), path: L.href("/blog") },
        { name: post.title, path: postHref },
      ]),
    ],
  };
  const sourceLinkProps = {
    href: post.sourceUrl,
    target: "_blank",
    rel: "noreferrer",
    className: "mt-2 inline-flex items-center text-sm font-semibold text-sky-700 hover:text-sky-800",
  };
  const externalLinkIcon = (
    <svg aria-hidden="true" className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5h5v5m-1-4L10 14M5 9v10h10" />
    </svg>
  );
  const dataGoKrLink = (
    <a key="data-go-kr" href="http://data.go.kr/" target="_blank" rel="noreferrer" className="font-semibold text-sky-700 underline underline-offset-2">data.go.kr</a>
  );

  return (
    <article className="site-page min-h-screen pb-20 pt-12 sm:pt-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(blogStructuredData) }}
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-12">
          <Link
            href={L.href("/blog")}
            className="group mb-8 flex items-center font-bold text-sky-700 transition-transform hover:-translate-x-1"
          >
            <svg
              aria-hidden="true"
              className="mr-1 h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M15 19l-7-7 7-7"
              ></path>
            </svg>
            {t("blog.backToList")}
          </Link>

          <header className="mb-10 text-center md:text-left">
            <span className="mb-6 inline-block rounded-full bg-sky-100 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-sky-700">
              {post.category}
            </span>
            <h1 className="mb-6 text-4xl font-extrabold leading-tight text-slate-900 md:text-5xl">
              {post.title}
            </h1>
            <div className="flex flex-wrap items-center justify-center gap-4 font-medium text-sky-600 md:justify-start">
              <time {...(L.isKorean ? {} : { dateTime: post.date })} className="flex items-center">
                <svg
                  aria-hidden="true"
                  className="mr-1.5 h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  ></path>
                </svg>
                {formatLocaleDate(localeCode, post.date)}
              </time>
              <span className="flex items-center text-sm text-slate-500">
                {fillMessage(t("blog.updatedAt"), { date: formatLocaleDate(localeCode, post.updatedAt) })}
              </span>
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-sky-50 px-2 py-0.5 text-sm text-sky-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </header>

          {post.coverImage ? (
            <div className="relative mb-10 overflow-hidden rounded-[2rem] border border-sky-100 bg-slate-950/90">
              <div className="relative aspect-[16/9] w-full">
                <Image
                  src={post.coverImage}
                  alt={post.coverAlt || post.title}
                  fill
                  preload
                  fetchPriority="high"
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 768px"
                />
              </div>
            </div>
          ) : null}

          {/* 본문 콘텐츠 */}
          <div className="prose prose-lg max-w-none rounded-[2rem] border border-sky-100 bg-white/90 p-5 shadow-soft sm:p-8 backdrop-blur-sm prose-headings:text-slate-900 prose-a:text-sky-600 hover:prose-a:text-sky-700 md:p-12">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkBodyHeadings]}>
              {post.content}
            </ReactMarkdown>
          </div>

          <AdBanner slot={blogAdSlot} className="mt-8" />

          <div className="mt-8 rounded-[1.5rem] border border-sky-100 bg-sky-50/70 p-6 text-sm leading-7 text-slate-700">
            <p className="font-semibold text-slate-900">{t("blog.noticeTitle")}</p>
            {L.isKorean ? (
              <p className="mt-2">
                {hasSourceLink
                  ? (
                    <>
                      이 글은 공공데이터포털(<a href="http://data.go.kr/" target="_blank" rel="noreferrer" className="font-semibold text-sky-700 underline underline-offset-2">data.go.kr</a>) 또는 공공기관 공개 정보를 바탕으로 AI가 작성하였습니다. 정확한 내용은 원문 링크를 통해 확인해주세요.
                    </>
                  )
                  : "이 글은 서울 생활형 공개 정보와 일반 안내 목적의 자료를 바탕으로 AI가 작성한 정보글입니다. 실제 방문이나 이용 전에는 관련 기관의 최신 안내를 다시 확인해주세요."}
              </p>
            ) : (
              <p className="mt-2">
                {hasSourceLink ? fillMessage(t("blog.noticeWithSource"), { link: dataGoKrLink }) : t("blog.noticeWithoutSource")}
              </p>
            )}

            <div className="mt-4 rounded-2xl border border-white/80 bg-white/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                {t("blog.officialCheck")}
              </p>
              {hasSourceLink ? (
                L.isKorean ? (
                  <a {...sourceLinkProps}>
                    {sourceHostLabel || "원문 링크"} 바로가기
                    {externalLinkIcon}
                  </a>
                ) : (
                  <a {...sourceLinkProps}>
                    {formatMessage(t("blog.sourceLink"), { site: sourceHostLabel || t("blog.sourceLinkFallback") })}
                    {externalLinkIcon}
                  </a>
                )
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  {post.sourceNote || t("blog.noSourceLink")}
                </p>
              )}
            </div>
          </div>

          {relatedPosts.length > 0 ? (
            <section aria-labelledby="related-posts-title" className="mt-16">
              <h2 id="related-posts-title" className="text-2xl font-extrabold text-slate-950">
                {t("blog.relatedHeading")}
              </h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {relatedPosts.map((relatedPost) => (
                  <Link
                    key={relatedPost.slug}
                    href={L.href(`/blog/${relatedPost.slug}`)}
                    className="rounded-2xl border border-sky-100 bg-sky-50/40 p-5 transition-colors hover:border-sky-200 hover:bg-sky-50"
                  >
                    <p className="text-xs font-bold text-sky-700">{formatLocaleDate(localeCode, relatedPost.date)}</p>
                    <h3 className="mt-2 line-clamp-2 text-lg font-bold text-slate-950">
                      {relatedPost.cardTitle}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                      {relatedPost.summary}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <div className="mt-16 border-t border-sky-100 pt-10 text-center">
             <Link
                href={L.href("/blog")}
                className="button-primary"
              >
                {t("blog.morePosts")}
              </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
