import { Geist, Geist_Mono, Noto_Sans_KR, Noto_Serif_KR } from "next/font/google";

// 한국어·외국어 루트 레이아웃과 404 페이지가 같은 글꼴을 쓴다.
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

export const SITE_FONT_CLASS_NAME = `${geistSans.variable} ${geistMono.variable} ${notoSansKr.variable} ${notoSerifKr.variable}`;
