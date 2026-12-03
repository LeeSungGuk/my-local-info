export const SITE_URL = "https://seoulcities.net";
export const SITE_NAME = "서울시티";

// next.config.ts의 trailingSlash: true와 같은 주소여야 308 없이 canonical과 일치한다
export function absolutePageUrl(path: string) {
  return `${SITE_URL}${path.endsWith("/") ? path : `${path}/`}`;
}
