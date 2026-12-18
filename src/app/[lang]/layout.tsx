import type { Metadata } from "next";
import "../globals.css";
import SiteDocument from "@/components/SiteDocument";
import { getSiteLocale } from "@/lib/i18n-locales";
import { getLocaleHomes } from "@/lib/i18n-pages";
import { getTranslator } from "@/lib/i18n-store";
import { NOINDEX_ROBOTS } from "@/lib/index-policy";
import { buildOrganizationStructuredData, buildSiteStructuredData } from "@/lib/json-ld";
import { buildSocialMetadata, buildTitleTemplate, DEFAULT_OG_IMAGE } from "@/lib/page-metadata";
import { SITE_URL } from "@/lib/site-config";

// 외국어판 루트 레이아웃. 페이지 목록은 [[...path]]/page.tsx가 정한다(번역이 준비된 페이지만).
export const dynamicParams = false;

type LayoutParams = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: LayoutParams }): Promise<Metadata> {
  const { lang } = await params;
  const locale = getSiteLocale(lang);
  if (!locale) return { robots: NOINDEX_ROBOTS };

  const t = getTranslator(locale.code);
  const title = t("site.homeTitle");
  const description = t("site.homeDescription");
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: buildTitleTemplate(locale.siteName) },
    description,
    alternates: { canonical: "./" },
    ...buildSocialMetadata({
      title,
      description,
      siteName: locale.siteName,
      ogLocale: locale.ogLocale,
      image: { ...DEFAULT_OG_IMAGE, alt: title },
    }),
    icons: {
      icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
      shortcut: ["/favicon.svg"],
    },
  };
}

export default async function ForeignRootLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: LayoutParams }>) {
  const { lang } = await params;
  const locale = getSiteLocale(lang);
  // 빌드용 자리표시자(BUILD_PLACEHOLDER_SEGMENT)다. 빌드 뒤 지운다.
  if (!locale) {
    return (
      <html lang="ko">
        <body>{children}</body>
      </html>
    );
  }

  const t = getTranslator(locale.code);
  const homePath = getLocaleHomes()[locale.code];
  const structuredData = homePath
    ? buildSiteStructuredData(t("site.homeDescription"), {
        homePath,
        name: locale.siteName,
        inLanguage: locale.langTag,
        includeSearchAction: false,
      })
    : buildOrganizationStructuredData();

  return (
    <SiteDocument localeCode={locale.code} structuredData={structuredData}>
      {children}
    </SiteDocument>
  );
}
