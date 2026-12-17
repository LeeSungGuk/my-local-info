import type { Metadata } from "next";
import { getSiteLocale } from "@/lib/i18n-locales";
import { withLanguageAlternates } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";
import { buildPageMetadata } from "@/lib/page-metadata";

export const ABOUT_PATH = "/about/";

// 소개 페이지. 한국어 경로(src/app/(ko)/about)와 외국어 경로(src/app/[lang])가 함께 쓴다.
export function buildAboutMetadata(localeCode: string): Metadata {
  const t = getTranslator(localeCode);
  const locale = getSiteLocale(localeCode);
  const metadata = buildPageMetadata({
    title: t("about.metaTitle"),
    description: t("about.metaDescription"),
    ...(locale && locale.pathPrefix ? { siteName: t("site.name"), ogLocale: locale.ogLocale } : {}),
  });
  return withLanguageAlternates(metadata, ABOUT_PATH);
}

export default function AboutView({ localeCode }: { localeCode: string }) {
  const t = getTranslator(localeCode);
  const sections = [
    ["about.purposeTitle", "about.purposeBody"],
    ["about.sourcesTitle", "about.sourcesBody"],
    ["about.methodTitle", "about.methodBody"],
  ] as const;

  return (
    <article className="site-page min-h-screen pb-20 pt-12 sm:pt-20">
      <div className="mx-auto max-w-4xl px-6">
        <div className="detail-article rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 md:p-12">
          <p className="text-sm font-semibold text-sky-700">{t("about.eyebrow")}</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
            {t("about.heading")}
          </h1>

          <div className="mt-10 space-y-8 text-slate-700">
            {sections.map(([titleKey, bodyKey]) => (
              <section key={titleKey}>
                <h2 className="text-xl font-bold text-slate-900">{t(titleKey)}</h2>
                <p className="mt-3 leading-7">{t(bodyKey)}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
