import { absolutePageUrl, SITE_NAME, SITE_URL } from "./site-config.ts";

export const SITE_LOGO = {
  path: "/logo.png",
  width: 512,
  height: 512,
};

const homeUrl = absolutePageUrl("/");

export const SITE_ORGANIZATION = {
  "@type": "Organization",
  "@id": `${homeUrl}#organization`,
  name: SITE_NAME,
  url: homeUrl,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}${SITE_LOGO.path}`,
    width: SITE_LOGO.width,
    height: SITE_LOGO.height,
  },
  sameAs: ["https://github.com/LeeSungGuk/my-local-info"],
};

interface SiteStructuredDataOptions {
  // 외국어판은 그 언어의 홈 주소·이름·언어를 쓴다. 기본값은 한국어판이다.
  homePath?: string;
  name?: string;
  inLanguage?: string;
  // 그 언어의 검색 페이지가 있을 때만 검색 동작을 넣는다.
  includeSearchAction?: boolean;
}

export function buildSiteStructuredData(
  description: string,
  { homePath = "/", name = SITE_NAME, inLanguage = "ko-KR", includeSearchAction = true }: SiteStructuredDataOptions = {},
) {
  const url = absolutePageUrl(homePath);
  const website = {
    "@type": "WebSite",
    "@id": `${url}#website`,
    name,
    url,
    description,
    inLanguage,
    publisher: { "@id": SITE_ORGANIZATION["@id"] },
    ...(includeSearchAction
      ? {
          potentialAction: {
            "@type": "SearchAction",
            target: {
              "@type": "EntryPoint",
              urlTemplate: `${absolutePageUrl("/search")}?q={search_term_string}`,
            },
            "query-input": "required name=search_term_string",
          },
        }
      : {}),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [SITE_ORGANIZATION, website] as const,
  };
}

// 그 언어의 홈이 아직 없는 외국어 페이지는 언어와 무관한 운영 주체 정보만 둔다.
export function buildOrganizationStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [SITE_ORGANIZATION] as const,
  };
}

export function buildBreadcrumbList(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ name, path }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: absolutePageUrl(path),
    })),
  };
}

export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
