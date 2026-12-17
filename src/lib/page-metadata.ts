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

export type SocialImage = {
  url: string;
  width?: number;
  height?: number;
  alt: string;
};

type SocialMetadataInput = {
  title: string;
  description: string;
  type?: "website" | "article";
  image?: SocialImage;
  // 외국어판은 그 언어의 사이트 이름과 og:locale을 준다. 기본값은 한국어판이다.
  siteName?: string;
  ogLocale?: string;
};

export function buildTitleTemplate(siteName: string = SITE_NAME) {
  return `%s | ${siteName}`;
}

export function withSiteName(pageTitle: string, siteName: string = SITE_NAME) {
  return buildTitleTemplate(siteName).replace("%s", pageTitle);
}

export function fitPageTitle(title: string) {
  const normalized = title.replace(/\s+/g, " ").trim();

  if (normalized.length <= MAX_PAGE_TITLE_LENGTH) {
    return normalized;
  }

  const cut = normalized.slice(0, MAX_PAGE_TITLE_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(" ");
  // 단어 중간에서 자르지 않되, 공백이 너무 앞에 있으면 글자 단위로 자른다.
  let head = lastSpace >= MAX_PAGE_TITLE_LENGTH / 2 ? cut.slice(0, lastSpace) : cut;

  // 닫히지 않은 괄호 앞에서 자른다. 자른 뒤 다른 괄호가 짝을 잃을 수 있어 다시 확인한다.
  let unclosed = findUnclosedOpenings(head);
  while (unclosed.length > 0 && unclosed[0] >= MAX_PAGE_TITLE_LENGTH / 3) {
    head = head.slice(0, unclosed[0]);
    unclosed = findUnclosedOpenings(head);
  }
  // 괄호가 맨 앞 근처라 남는 글이 너무 짧으면 그 괄호 문자만 뺀다.
  head = head.split("").filter((_, index) => !unclosed.includes(index)).join("");

  return `${head.replace(/[\s·,:|―–-]+$/u, "")}…`;
}

const BRACKET_PAIRS: Record<string, string> = {
  "(": ")",
  "[": "]",
  "{": "}",
  "<": ">",
  "〈": "〉",
  "《": "》",
  "「": "」",
  "『": "』",
  "【": "】",
  "〔": "〕",
  "（": "）",
  "［": "］",
};
const CLOSING_BRACKETS = new Set(Object.values(BRACKET_PAIRS));

function findUnclosedOpenings(text: string) {
  const stack: { char: string; index: number }[] = [];
  const unclosed: number[] = [];

  text.split("").forEach((char, index) => {
    if (char in BRACKET_PAIRS) {
      stack.push({ char, index });
    } else if (CLOSING_BRACKETS.has(char)) {
      const openIndex = stack.findLastIndex((open) => BRACKET_PAIRS[open.char] === char);
      if (openIndex >= 0) {
        unclosed.push(...stack.slice(openIndex + 1).map((open) => open.index));
        stack.splice(openIndex);
      }
    }
  });

  return [...unclosed, ...stack.map((open) => open.index)].sort((a, b) => a - b);
}

export function buildSocialMetadata({
  title,
  description,
  type = "website",
  image = DEFAULT_OG_IMAGE,
  siteName = SITE_NAME,
  ogLocale = "ko_KR",
}: SocialMetadataInput): Metadata {
  return {
    openGraph: {
      title,
      description,
      url: "./",
      siteName,
      locale: ogLocale,
      type,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

// 페이지 title은 레이아웃의 PAGE_TITLE_TEMPLATE으로 브랜드가 붙는다. openGraph·twitter에는 템플릿이 적용되지 않아 직접 붙인다.
export function buildPageMetadata({ title, description, type, image, siteName, ogLocale }: SocialMetadataInput): Metadata {
  const pageTitle = fitPageTitle(title);

  return {
    title: pageTitle,
    description,
    ...buildSocialMetadata({ title: withSiteName(pageTitle, siteName), description, type, image, siteName, ogLocale }),
  };
}
