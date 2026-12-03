import type { Metadata } from "next";
import { SITE_NAME } from "./site-config.ts";

export const PAGE_TITLE_TEMPLATE = `%s | ${SITE_NAME}`;
export const MAX_FULL_TITLE_LENGTH = 60;
const MAX_PAGE_TITLE_LENGTH = MAX_FULL_TITLE_LENGTH - PAGE_TITLE_TEMPLATE.replace("%s", "").length;

export const DEFAULT_OG_IMAGE = {
  url: "/og-default.png",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} | 서울 상황별 나들이 가이드`,
};

type SocialMetadataInput = {
  title: string;
  description: string;
  type?: "website" | "article";
};

export function withSiteName(pageTitle: string) {
  return PAGE_TITLE_TEMPLATE.replace("%s", pageTitle);
}

export function fitPageTitle(title: string) {
  const normalized = title.replace(/\s+/g, " ").trim();

  if (normalized.length <= MAX_PAGE_TITLE_LENGTH) {
    return normalized;
  }

  const cut = normalized.slice(0, MAX_PAGE_TITLE_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(" ");
  // 단어 중간에서 자르지 않되, 공백이 너무 앞에 있으면 글자 단위로 자른다.
  const head = lastSpace >= MAX_PAGE_TITLE_LENGTH / 2 ? cut.slice(0, lastSpace) : cut;

  return `${head.replace(/[\s([{<〈《「『【·,:|―–-]+$/u, "")}…`;
}

export function buildSocialMetadata({ title, description, type = "website" }: SocialMetadataInput): Metadata {
  return {
    openGraph: {
      title,
      description,
      url: "./",
      siteName: SITE_NAME,
      locale: "ko_KR",
      type,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

// 페이지 title은 레이아웃의 PAGE_TITLE_TEMPLATE으로 브랜드가 붙는다. openGraph·twitter에는 템플릿이 적용되지 않아 직접 붙인다.
export function buildPageMetadata({ title, description, type }: SocialMetadataInput): Metadata {
  const pageTitle = fitPageTitle(title);

  return {
    title: pageTitle,
    description,
    ...buildSocialMetadata({ title: withSiteName(pageTitle), description, type }),
  };
}
