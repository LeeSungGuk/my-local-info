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

export function buildSiteStructuredData(description: string) {
  const website = {
    "@type": "WebSite",
    "@id": `${homeUrl}#website`,
    name: SITE_NAME,
    url: homeUrl,
    description,
    inLanguage: "ko-KR",
    publisher: { "@id": SITE_ORGANIZATION["@id"] },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absolutePageUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return {
    "@context": "https://schema.org",
    "@graph": [SITE_ORGANIZATION, website] as const,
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
