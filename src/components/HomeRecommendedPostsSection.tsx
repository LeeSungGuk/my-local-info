import Image from "next/image";
import Link from "@/components/SiteLink";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView, type PostCard } from "@/lib/i18n-view";

// 외국어판은 카드에 보이는 칸이 번역된 최근 글이다(HomeView).
export default function HomeRecommendedPostsSection({ posts, localeCode = DEFAULT_LOCALE }: { posts: PostCard[]; localeCode?: string }) {
  if (posts.length === 0) {
    return null;
  }
  const L = getLocaleView(localeCode);
  const { t } = L;

  return (
    <section className="border-y border-slate-200/70">
      <div className="home-section">
        <div className="home-section-top">
          <div>
            <p className="eyebrow">
              {t("home.postsEyebrow")}
            </p>
            <h2 className="section-heading">
              {t("home.postsHeading")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {t("home.postsIntro")}
            </p>
          </div>
          <Link
            href={L.href("/blog")}
            className="section-link hidden sm:inline-flex"
          >
            {t("home.postsAll")}
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {posts.map((post) => (
            <Link
              key={post.slug}
              href={L.href(`/blog/${post.slug}`)}
              className="group min-w-0"
            >
              {post.coverImage ? (
                <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
                  <Image
                    src={post.coverImage}
                    alt=""
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                </div>
              ) : null}
              <div className="px-1 pt-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-sky-700">
                    {post.category}
                  </span>
                  <time
                    className="text-xs font-medium text-slate-400"
                    {...(L.isKorean ? {} : { dateTime: post.date })}
                  >
                    {formatLocaleDate(localeCode, post.date)}
                  </time>
                </div>
                <h3 className="blog-card-title text-slate-950 transition-colors group-hover:text-sky-700">
                  {post.cardTitle}
                </h3>
                <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
                  {post.summary}
                </p>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-6 sm:hidden">
          <Link
            href={L.href("/blog")}
            className="inline-flex min-h-11 items-center rounded-full border border-sky-200 bg-white px-4 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-50"
          >
            {t("home.postsAll")}
          </Link>
        </div>
      </div>
    </section>
  );
}
