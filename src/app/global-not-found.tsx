import type { Metadata } from "next";
import "./globals.css";
import SiteDocument from "@/components/SiteDocument";
import Link from "@/components/SiteLink";
import { MESSAGES } from "@/lib/i18n-messages";
import { buildSiteStructuredData } from "@/lib/json-ld";

// 한국어·외국어 루트 레이아웃이 둘이라 404 페이지는 레이아웃 밖에서 직접 그린다(next.config.ts experimental.globalNotFound).
export const metadata: Metadata = {
  title: "404: 페이지를 찾을 수 없습니다",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <SiteDocument localeCode="ko" structuredData={buildSiteStructuredData(MESSAGES["site.homeDescription"])}>
      <section className="site-page mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
        <p className="text-sm font-semibold text-sky-700">404</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">페이지를 찾을 수 없습니다</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">주소가 바뀌었거나 없어진 페이지입니다.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-slate-950 px-5 text-sm font-semibold text-white">
          홈으로
        </Link>
      </section>
    </SiteDocument>
  );
}
