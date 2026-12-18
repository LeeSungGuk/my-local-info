import Link from "@/components/SiteLink";
import { DEFAULT_LOCALE, getSiteName, localizePath } from "@/lib/i18n-locales";
import { getLocaleView, pickMessages, type LocaleView } from "@/lib/i18n-view";
import { HOME_COVER_KEYS } from "@/lib/messages/home";
import { SEARCH_BOX_KEYS } from "@/lib/messages/search";
import type { SituationGuide } from "@/lib/situations";
import HomeUnifiedSearch from "./HomeUnifiedSearch";
import SeoulCover, { type CoverKind } from "./design/SeoulCover";

const flyers = [
  { kind: "kids", href: "/situations/kids", labelKey: "home.flyerKids" },
  { kind: "rainy-day", href: "/situations/rainy-day", labelKey: "home.flyerRainyDay" },
  { kind: "events", href: "/events", labelKey: "home.flyerEvents" },
  { kind: "free", href: "/situations/free", labelKey: "home.flyerFree" },
] as const satisfies readonly { kind: CoverKind; href: string; labelKey: string }[];

// 외국어판 표지 글자. 한국어판은 표지 기본값(한국어)을 쓴다.
export function coverText(L: LocaleView, kind: CoverKind) {
  if (L.isKorean) return {};
  return { title: L.t(HOME_COVER_KEYS[kind].title), note: L.t(HOME_COVER_KEYS[kind].note), brand: getSiteName(L.localeCode) };
}

export default function HomeHero({ situations, localeCode = DEFAULT_LOCALE }: { situations: SituationGuide[]; localeCode?: string }) {
  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="hero-content">
        <p className="eyebrow">{t("home.heroEyebrow")}</p>
        <h1 id="home-title" className="hero-title">{t("home.heroTitleLine1")}<br /><span className="hero-gradient">{t("home.heroTitleLine2")}</span></h1>
        <p className="hero-description">{t("home.heroDescriptionLine1")}<br />{t("home.heroDescriptionLine2")}</p>
        {L.isKorean ? (
          <HomeUnifiedSearch />
        ) : (
          <HomeUnifiedSearch
            locale={{
              text: pickMessages(t, SEARCH_BOX_KEYS),
              indexUrl: localizePath(localeCode, "/data/search.json"),
              searchPath: L.href("/search"),
            }}
          />
        )}
        <nav className="hero-shortcuts" aria-label={t("home.shortcutsLabel")}>
          {situations.map((situation) => <Link key={situation.slug} href={L.href(situation.href)}>{ts(situation.eyebrow)}<span aria-hidden="true" className="ml-2">→</span></Link>)}
        </nav>
      </div>
      <div className="hero-flyers">
        {flyers.map((flyer) => <Link key={flyer.kind} href={L.href(flyer.href)} className="hero-flyer" aria-label={t(flyer.labelKey)}><SeoulCover kind={flyer.kind} {...coverText(L, flyer.kind)} /></Link>)}
      </div>
    </section>
  );
}
