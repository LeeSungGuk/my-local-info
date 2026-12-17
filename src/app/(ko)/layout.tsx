import type { Metadata } from "next";
import "../globals.css";
import SiteDocument from "@/components/SiteDocument";
import { MESSAGES } from "@/lib/i18n-messages";
import { buildSiteStructuredData } from "@/lib/json-ld";
import { buildSocialMetadata, PAGE_TITLE_TEMPLATE } from "@/lib/page-metadata";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";

// 한국어판 루트 레이아웃. 외국어판은 src/app/[lang]/layout.tsx가 따로 <html lang>을 정한다.
const siteUrl = SITE_URL;
const homeTitle = MESSAGES["site.homeTitle"];
const homeDescription = MESSAGES["site.homeDescription"];
const siteStructuredData = buildSiteStructuredData(homeDescription);

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: homeTitle,
    template: PAGE_TITLE_TEMPLATE,
  },
  description: homeDescription,
  // "./"는 Next.js가 각 페이지 경로로 풀고 trailingSlash를 붙인다. 쿼리 주소(?view=)도 원래 주소를 가리킨다.
  alternates: {
    canonical: "./",
  },
  // 페이지가 자기 값을 주지 않으면 이 홈 값을 그대로 물려받는다. 페이지는 buildPageMetadata를 쓴다.
  ...buildSocialMetadata({ title: homeTitle, description: homeDescription }),
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.svg"],
  },
  // 네이버 서치어드바이저 소유확인용 공개 값. Google은 DNS TXT로 인증해 여기 넣지 않는다.
  verification: {
    other: {
      "naver-site-verification": "7d1c151c39a2c38541f87ebb3edc97d14e3ac30a",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <SiteDocument
      localeCode="ko"
      structuredData={siteStructuredData}
      head={
        // 목록 페이지가 metadata.alternates를 덮어써서 RSS 링크는 여기 한 곳에 직접 둔다.
        <link rel="alternate" type="application/rss+xml" title={SITE_NAME} href="/rss.xml" />
      }
    >
      {children}
    </SiteDocument>
  );
}
