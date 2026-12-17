import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/SiteLink";
import { notFound } from "next/navigation";
import { getAllPosts } from "@/lib/posts";
import {
  getAllSituations,
  getRelatedPostsForSituation,
  getSituationBySlug,
  type SituationAccent,
} from "@/lib/situations";
import { serializeJsonLd } from "@/lib/json-ld";
import { absolutePageUrl } from "@/lib/site-config";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { getLocaleView, localizeItems, POST_COVER_CARD_FIELDS } from "@/lib/i18n-view";

const SITUATION_RELATED_POST_COUNT = 3;

function situationFromPath(koreanPath: string) {
  return getSituationBySlug(koreanPath.split("/").filter(Boolean).at(-1) ?? "");
}

const accentClasses: Record<
  SituationAccent,
  {
    badge: string;
    panel: string;
    button: string;
  }
> = {
  sky: {
    badge: "border-sky-200 bg-sky-50 text-sky-700",
    panel: "border-sky-100 bg-sky-50/70",
    button: "bg-sky-600 hover:bg-sky-700",
  },
  teal: {
    badge: "border-teal-200 bg-teal-50 text-teal-700",
    panel: "border-teal-100 bg-teal-50/70",
    button: "bg-teal-600 hover:bg-teal-700",
  },
  amber: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    panel: "border-amber-100 bg-amber-50/70",
    button: "bg-amber-600 hover:bg-amber-700",
  },
};

// 상황별 코스 페이지(/situations/{상황}/). 한국어 경로와 외국어 경로가 함께 쓴다.
export function buildSituationMetadata(localeCode: string, koreanPath: string): Metadata {
  const situation = situationFromPath(koreanPath);

  if (!situation) {
    return {};
  }

  const { ts } = getLocaleView(localeCode);
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: ts(situation.title),
    description: ts(situation.summary),
  });
}

// 외국어판의 관련 글은 글 머리가 번역된 글만 보여 준다. 통합 검색은 한국어 검색어로 찾는다.
export default function SituationView({ localeCode, koreanPath }: { localeCode: string; koreanPath: string }) {
  const situation = situationFromPath(koreanPath);

  if (!situation) {
    notFound();
  }

  const { t, ts, href, isKorean, langTag } = getLocaleView(localeCode);
  const relatedPosts = localizeItems(
    localeCode,
    getRelatedPostsForSituation(situation, getAllPosts()),
    POST_COVER_CARD_FIELDS,
  ).slice(0, SITUATION_RELATED_POST_COUNT);
  const accent = accentClasses[situation.accent];
  const otherSituations = getAllSituations().filter(
    (candidate) => candidate.slug !== situation.slug
  );
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: ts(situation.title),
    description: ts(situation.summary),
    url: absolutePageUrl(href(situation.href)),
    ...(isKorean ? {} : { inLanguage: langTag }),
    hasPart: relatedPosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: absolutePageUrl(href(`/blog/${post.slug}`)),
      datePublished: post.date,
    })),
  };
  // 외국어판은 그 언어의 검색어로 그 언어의 통합 검색을 연다(검색 목록은 번역된 글만 담는다).
  const searchHref = href(`/search?q=${encodeURIComponent(ts(situation.searchIntent))}`);

  return (
    <div className="site-page min-h-screen pb-20 pt-12 sm:pt-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <Link
          href={href("/#situations")}
          className="mb-8 inline-flex items-center text-sm font-bold text-sky-700 transition-transform hover:-translate-x-1"
        >
          <svg
            aria-hidden="true"
            className="mr-1 h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          {t("situation.backLink")}
        </Link>

        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <div>
            <span
              className={`mb-5 inline-flex rounded-full border px-4 py-1.5 text-sm font-bold ${accent.badge}`}
            >
              {ts(situation.eyebrow)}
            </span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl">
              {ts(situation.title)}
            </h1>
            <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">
              {ts(situation.heroDescription)}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {situation.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm font-medium text-slate-600"
                >
                  #{ts(tag)}
                </span>
              ))}
            </div>
          </div>

          <aside className={`rounded-[2rem] border p-6 shadow-soft ${accent.panel}`}>
            <p className="text-sm font-bold text-slate-500">{t("situation.searchLabel")}</p>
            <p className="mt-3 text-2xl font-bold text-slate-950">
              {ts(situation.searchIntent)}
            </p>
            <p className="mt-4 leading-7 text-slate-600">
              {t("situation.searchLead")}
            </p>
            <Link
              href={searchHref}
              className={`mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-md px-5 text-sm font-bold text-white transition-colors ${accent.button}`}
            >
              {t("situation.searchLink")}
            </Link>
          </aside>
        </div>
      </section>

      <section className="mx-auto mt-12 grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-3">
        {situation.guideSections.map((section) => (
          <article
            key={section.title}
            className="rounded-[1.75rem] border border-slate-100 bg-white p-6 shadow-soft"
          >
            <h2 className="text-xl font-bold text-slate-950">{ts(section.title)}</h2>
            <p className="mt-3 leading-7 text-slate-600">{ts(section.body)}</p>
          </article>
        ))}
      </section>

      <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-sm font-bold tracking-[0.18em] text-sky-600">
                {t("situation.relatedEyebrow")}
              </p>
              <h2 className="text-2xl font-bold text-slate-950">
                {t("situation.relatedHeading")}
              </h2>
            </div>
          </div>

          {relatedPosts.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {relatedPosts.map((post) => (
                <Link
                  key={post.slug}
                  href={href(`/blog/${post.slug}`)}
                  className="group overflow-hidden rounded-[1.5rem] border border-sky-100 bg-sky-50/40 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_18px_36px_rgba(56,189,248,0.14)]"
                >
                  {post.coverImage ? (
                    <div className="relative h-36 overflow-hidden bg-slate-950/90">
                      <Image
                        src={post.coverImage}
                        alt={post.coverAlt || post.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    </div>
                  ) : null}
                  <div className="p-5">
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-sky-700">
                      {post.category}
                    </span>
                    <h3 className="mt-3 line-clamp-2 text-lg font-bold text-slate-950 group-hover:text-sky-700">
                      {post.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                      {post.summary}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-slate-50 p-5 text-slate-500">
              {t("situation.noRelatedPosts")}
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto mt-12 grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl font-bold text-slate-950">
            {t("situation.checklistHeading")}
          </h2>
          <ul className="mt-5 space-y-3">
            {situation.checklist.map((item) => (
              <li key={item} className="flex gap-3 leading-7 text-slate-700">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                  ✓
                </span>
                <span>{ts(item)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-soft sm:p-8">
          <h2 className="text-2xl font-bold text-slate-950">{t("situation.officialHeading")}</h2>
          <p className="mt-4 leading-7 text-slate-600">
            {t("situation.officialText")}
          </p>
          <Link
            href={href("/blog")}
            className={`mt-6 inline-flex rounded-full px-5 py-3 text-sm font-bold text-white transition-colors ${accent.button}`}
          >
            {t("situation.morePostsLink")}
          </Link>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <h2 className="mb-5 text-2xl font-bold text-slate-950">
          {t("situation.otherHeading")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {otherSituations.map((candidate) => (
            <Link
              key={candidate.slug}
              href={href(candidate.href)}
              className="rounded-[1.5rem] border border-slate-100 bg-white p-5 shadow-soft transition-all hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(15,23,42,0.08)]"
            >
              <p className="text-sm font-bold text-sky-700">
                {ts(candidate.eyebrow)}
              </p>
              <h3 className="mt-2 text-lg font-bold text-slate-950">
                {ts(candidate.cardTitle)}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
                {ts(candidate.summary)}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
