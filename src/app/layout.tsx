import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FloatingChatbot from "@/components/FloatingChatbot";
import { getNormalizedAdSenseId, shouldRenderAdSenseScript } from "@/lib/adsense-config";
import { getNormalizedGaId, shouldRenderGaScript } from "@/lib/ga-config";
import { buildSiteStructuredData, serializeJsonLd } from "@/lib/json-ld";
import { buildSocialMetadata, PAGE_TITLE_TEMPLATE } from "@/lib/page-metadata";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";
import chatData from "../../chat-data.json";

const siteUrl = SITE_URL;
const homeTitle = "서울시티 | 서울 상황별 나들이 가이드";
const homeDescription =
  "아이와 갈 곳, 비 오는 날, 무료·저비용 코스처럼 상황별로 서울 나들이 장소와 공식 정보를 정리합니다.";
const gaId = getNormalizedGaId(process.env.NEXT_PUBLIC_GA_ID);
const shouldLoadGaScript = shouldRenderGaScript(gaId);
const adSenseId = getNormalizedAdSenseId(process.env.NEXT_PUBLIC_ADSENSE_ID);
const shouldLoadAdSenseScript = shouldRenderAdSenseScript({
  adSenseId,
  enabledFlag: process.env.NEXT_PUBLIC_ADSENSE_ENABLED,
});
const siteStructuredData = buildSiteStructuredData(homeDescription);

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoSansKr = Noto_Sans_KR({
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-noto-sans-kr",
  display: "swap",
  preload: false,
});

const notoSerifKr = Noto_Serif_KR({
  weight: "500",
  variable: "--font-noto-serif-kr",
  display: "swap",
  preload: false,
});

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
    <html lang="ko">
      <head>
        {/* 목록 페이지가 metadata.alternates를 덮어써서 RSS 링크는 여기 한 곳에 직접 둔다. */}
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
        className={`${geistSans.variable} ${geistMono.variable} ${notoSansKr.variable} ${notoSerifKr.variable} antialiased`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteStructuredData) }}
        />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-slate-950 focus:px-5 focus:py-3 focus:text-white">본문 바로가기</a>
        <Header />
        <main id="main-content" className="min-h-screen">{children}</main>
        <Footer />
        <FloatingChatbot items={chatData} />
      </body>
    </html>
  );
}
