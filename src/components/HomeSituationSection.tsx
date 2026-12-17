import Link from "@/components/SiteLink";
import { formatMessage } from "@/lib/i18n-format";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView } from "@/lib/i18n-view";
import type { SituationGuide } from "@/lib/situations";
import { coverText } from "./HomeHero";
import SeoulCover from "./design/SeoulCover";

// 통합 검색 링크는 그 언어의 검색어(상황 안내의 번역)로 그 언어의 통합 검색을 연다.
export default function HomeSituationSection({ situations, localeCode = DEFAULT_LOCALE }: { situations: SituationGuide[]; localeCode?: string }) {
  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  return (
    <section id="situations" className="home-section">
      <div className="home-section-top">
        <div>
          <h2 className="section-heading">{t("home.situationsHeading")}</h2>
          <p className="mt-3 text-sm leading-6 text-slate-500">{t("home.situationsIntro")}</p>
        </div>
        <span className="hidden text-xs text-slate-500 sm:block">{`${t("home.situationsCount")} `}<span className="ml-2 rounded-full border border-slate-200 px-2 py-1">0{situations.length}</span></span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-7">
        {situations.map((situation) => {
          const href = L.href(situation.href);
          return (
            <article key={situation.slug} className="editorial-card">
              <Link href={href} className="block" aria-label={formatMessage(t("home.situationCoverLink"), { title: ts(situation.title) })}><SeoulCover kind={situation.slug} {...coverText(L, situation.slug)} /></Link>
              <div className="px-1 pt-5">
                <p className="text-xs font-semibold text-sky-700">{ts(situation.eyebrow)}</p>
                <h3 className="mt-2 text-base font-bold tracking-tight sm:text-lg"><Link href={href} className="hover:text-sky-700">{ts(situation.cardTitle)}</Link></h3>
                <p className="mt-3 line-clamp-3 text-xs leading-6 text-slate-500 sm:text-sm sm:leading-7">{ts(situation.summary)}</p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-x-2 border-t border-slate-200 pt-2">
                  <Link href={href} className="section-link">{`${t("home.readMore")} `}<span aria-hidden="true">→</span></Link>
                  <Link href={L.href("/search?q=" + encodeURIComponent(ts(situation.searchIntent)))} className="section-link">{`${t("home.situationSearch")} `}<span aria-hidden="true">→</span></Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
