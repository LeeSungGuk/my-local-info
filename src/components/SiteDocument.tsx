import type { ReactNode } from "react";
import FloatingChatbot from "@/components/FloatingChatbot";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import LanguageChooser from "@/components/i18n/LanguageChooser";
import type { LanguageOption } from "@/components/i18n/LanguageMenu";
import { getNormalizedAdSenseId, shouldRenderAdSenseScript } from "@/lib/adsense-config";
import { getNormalizedGaId, shouldRenderGaScript } from "@/lib/ga-config";
import { DEFAULT_LOCALE, getSiteLocale, SITE_LOCALES } from "@/lib/i18n-locales";
import { getForeignPages, getLocaleHomes, hasForeignPages, localizedHref } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";
import { serializeJsonLd } from "@/lib/json-ld";
import { SITE_NAME } from "@/lib/site-config";
import { SITE_FONT_CLASS_NAME } from "@/lib/site-fonts";
import chatData from "../../chat-data.json";

const gaId = getNormalizedGaId(process.env.NEXT_PUBLIC_GA_ID);
const shouldLoadGaScript = shouldRenderGaScript(gaId);
const adSenseId = getNormalizedAdSenseId(process.env.NEXT_PUBLIC_ADSENSE_ID);
const shouldLoadAdSenseScript = shouldRenderAdSenseScript({
  adSenseId,
  enabledFlag: process.env.NEXT_PUBLIC_ADSENSE_ENABLED,
});

const NAVIGATION = [
  ["/", "nav.home"], ["/#situations", "nav.situations"], ["/districts", "nav.districts"],
  ["/food", "nav.food"], ["/events", "nav.events"], ["/benefits", "nav.benefits"],
  ["/blog", "nav.blog"], ["/about", "nav.about"],
] as const;
const FOOTER_QUICK_LINKS = [
  ["/", "nav.home"], ["/events", "nav.events"], ["/districts", "nav.districts"], ["/food", "nav.food"],
  ["/benefits", "nav.benefits"], ["/blog", "nav.blog"], ["/search", "nav.search"],
] as const;
const FOOTER_NOTICES = [
  ["/notice", "nav.notice"], ["/privacy", "nav.privacy"], ["/disclosure", "nav.disclosure"], ["/contact", "nav.contact"],
] as const;

const LANGUAGE_OPTIONS: LanguageOption[] = SITE_LOCALES.map(({ code, nativeName, flag, langTag }) => ({ code, nativeName, flag, langTag }));

interface SiteDocumentProps {
  localeCode: string;
  structuredData: unknown;
  children: ReactNode;
}

// 한국어·외국어 루트 레이아웃과 404 페이지가 함께 쓰는 문서 틀(html, 머리말, 꼬리말, 언어 메뉴).
// 링크는 그 언어판이 있으면 그 언어판으로, 없으면 한국어판으로 간다.
export default function SiteDocument({ localeCode, structuredData, children }: SiteDocumentProps) {
  const locale = getSiteLocale(localeCode) ?? SITE_LOCALES[0];
  const t = getTranslator(locale.code);
  const pages = getForeignPages();
  const href = (koreanHref: string) => localizedHref(locale.code, koreanHref, pages);
  const localeHomes = getLocaleHomes(pages);
  const showLanguageChoice = hasForeignPages(pages);
  const homeHref = href("/");

  return (
    <html lang={locale.langTag}>
      {/* 루트 레이아웃이 그리는 문서 틀이라 App Router 방식대로 <head>를 직접 쓴다. 규칙은 app/ 밖 파일을 pages 방식으로 본다. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        {/* 모든 문서(외국어판·404 포함)가 RSS를 알린다. 목록 페이지가 metadata.alternates를 덮어써서 metadata 대신 여기 둔다. */}
        <link rel="alternate" type="application/rss+xml" title={SITE_NAME} href="/rss.xml" />
        {shouldLoadGaScript ? (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag("js", new Date());
gtag("config", ${JSON.stringify(gaId)});
`,
              }}
            />
          </>
        ) : null}
        {shouldLoadAdSenseScript ? (
          <script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adSenseId}`}
            crossOrigin="anonymous"
          />
        ) : null}
      </head>
      <body
        data-design-template="luma"
        className={`${SITE_FONT_CLASS_NAME} antialiased`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-slate-950 focus:px-5 focus:py-3 focus:text-white">{t("chrome.skipToContent")}</a>
        <Header
          homeHref={homeHref}
          copy={{
            siteName: locale.siteName,
            homeAria: t("chrome.homeAria"),
            mainMenu: t("chrome.mainMenu"),
            mobileMenu: t("chrome.mobileMenu"),
            menuOpen: t("chrome.menuOpen"),
            menuClose: t("chrome.menuClose"),
            browseSeoul: t("chrome.browseSeoul"),
          }}
          navigation={NAVIGATION.map(([koreanHref, key]) => ({ href: href(koreanHref), match: koreanHref, label: t(key) }))}
          languageMenu={
            showLanguageChoice
              ? { currentLocale: locale.code, options: LANGUAGE_OPTIONS, localeHomes, buttonLabel: t("language.menuButton") }
              : undefined
          }
        />
        <main id="main-content" className="min-h-screen">{children}</main>
        <Footer
          homeHref={homeHref}
          copy={{
            siteName: locale.siteName,
            taglineLine1: t("footer.taglineLine1"),
            taglineLine2: t("footer.taglineLine2"),
            description: t("footer.description"),
            browse: t("footer.browse"),
            info: t("footer.info"),
            copyright: t("footer.copyright"),
            seoulOpenData: t("footer.seoulOpenData"),
            publicDataPortal: t("footer.publicDataPortal"),
          }}
          quickLinks={FOOTER_QUICK_LINKS.map(([koreanHref, key]) => ({ href: href(koreanHref), label: t(key) }))}
          notices={FOOTER_NOTICES.map(([koreanHref, key]) => ({ href: href(koreanHref), label: t(key) }))}
        />
        {/* 챗봇 답변은 한국어 자료(chat-data.json)라 한국어판에만 둔다. */}
        {locale.code === DEFAULT_LOCALE ? <FloatingChatbot items={chatData} /> : null}
        {showLanguageChoice ? (
          <LanguageChooser
            currentLocale={locale.code}
            options={LANGUAGE_OPTIONS}
            localeHomes={localeHomes}
            title={t("language.chooserTitle")}
            note={t("language.chooserNote")}
            closeLabel={t("language.close")}
          />
        ) : null}
      </body>
    </html>
  );
}
