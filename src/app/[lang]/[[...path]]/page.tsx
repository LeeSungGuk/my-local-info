import type { Metadata } from "next";
import type { ComponentType } from "react";
import AboutView, { buildAboutMetadata } from "@/components/pages/AboutView";
import ContactView, { buildContactMetadata } from "@/components/pages/ContactView";
import DisclosureView, { buildDisclosureMetadata } from "@/components/pages/DisclosureView";
import NoticeView, { buildNoticeMetadata } from "@/components/pages/NoticeView";
import PrivacyView, { buildPrivacyMetadata } from "@/components/pages/PrivacyView";
import { BUILD_PLACEHOLDER_SEGMENT } from "@/lib/deploy-files";
import { findForeignPage, getForeignPages } from "@/lib/i18n-pages";
import { NOINDEX_ROBOTS } from "@/lib/index-policy";

// 외국어판 페이지 하나가 모든 외국어 주소를 맡는다. 페이지 종류마다 한국어판과 같은 화면(View)을 그 언어로 그린다.
export const dynamicParams = false;

const PAGE_VIEWS: Record<string, { View: ComponentType<{ localeCode: string }>; metadata: (localeCode: string) => Metadata }> = {
  about: { View: AboutView, metadata: buildAboutMetadata },
  contact: { View: ContactView, metadata: buildContactMetadata },
  disclosure: { View: DisclosureView, metadata: buildDisclosureMetadata },
  notice: { View: NoticeView, metadata: buildNoticeMetadata },
  privacy: { View: PrivacyView, metadata: buildPrivacyMetadata },
};

type PageParams = Promise<{ lang: string; path?: string[] }>;

function toKoreanPath(path: string[] = []) {
  return path.length === 0 ? "/" : `/${path.map((segment) => decodeURIComponent(segment)).join("/")}/`;
}

export function generateStaticParams() {
  const pages = getForeignPages().filter((page) => page.kind in PAGE_VIEWS);
  if (pages.length === 0) return [{ lang: BUILD_PLACEHOLDER_SEGMENT, path: [] }];
  return pages.map((page) => ({ lang: page.localeCode, path: page.koreanPath.split("/").filter(Boolean) }));
}

export async function generateMetadata({ params }: { params: PageParams }): Promise<Metadata> {
  const { lang, path } = await params;
  const page = findForeignPage(lang, toKoreanPath(path));
  const view = page ? PAGE_VIEWS[page.kind] : undefined;
  return view ? view.metadata(lang) : { robots: NOINDEX_ROBOTS };
}

export default async function ForeignPage({ params }: { params: PageParams }) {
  const { lang, path } = await params;
  const page = findForeignPage(lang, toKoreanPath(path));
  const view = page ? PAGE_VIEWS[page.kind] : undefined;
  if (!view) return null;
  return <view.View localeCode={lang} />;
}
