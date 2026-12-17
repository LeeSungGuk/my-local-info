import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import {
  buildBreadcrumbList,
  buildOrganizationStructuredData,
  buildSiteStructuredData,
  serializeJsonLd,
  SITE_LOGO,
  SITE_ORGANIZATION,
} from "./json-ld.ts";

test("json-ld serialization never emits a closing script tag", () => {
  const output = serializeJsonLd({
    name: "</script><script>alert(1)</script>",
  });

  assert.equal(output.includes("<"), false);
  assert.equal(output.toLowerCase().includes("</script"), false);
});

test("json-ld serialization round-trips to the original data", () => {
  const data = {
    "@type": "Article",
    headline: "a < b </script> & 한글 제목",
    tags: ["서울", "<b>bold</b>"],
  };

  assert.deepEqual(JSON.parse(serializeJsonLd(data)), data);
});

test("site organization names the brand and points to its logo and repository", () => {
  assert.equal(SITE_ORGANIZATION.name, "서울시티");
  assert.equal(SITE_ORGANIZATION.url, "https://seoulcities.net/");
  assert.equal(SITE_ORGANIZATION.logo.url, "https://seoulcities.net/logo.png");
  assert.deepEqual(SITE_ORGANIZATION.sameAs, ["https://github.com/LeeSungGuk/my-local-info"]);
});

test("site logo file exists at the declared size", () => {
  const logoPath = new URL(`../../public${SITE_LOGO.path}`, import.meta.url);
  assert.ok(existsSync(logoPath), "public logo file exists");
  const png = readFileSync(logoPath);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [SITE_LOGO.width, SITE_LOGO.height]);
});

test("website structured data links the organization and offers site search", () => {
  const data = buildSiteStructuredData("설명");
  const [organization, website] = data["@graph"];

  assert.equal(organization, SITE_ORGANIZATION);
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.name, "서울시티");
  assert.equal(website.url, "https://seoulcities.net/");
  assert.deepEqual(website.publisher, { "@id": SITE_ORGANIZATION["@id"] });
  assert.equal(
    website.potentialAction?.target.urlTemplate,
    "https://seoulcities.net/search/?q={search_term_string}",
  );
  assert.equal(website.potentialAction?.["query-input"], "required name=search_term_string");
  assert.equal(website.inLanguage, "ko-KR");
});

test("foreign website structured data uses the locale home and language without site search", () => {
  const data = buildSiteStructuredData("Description", {
    homePath: "/en/",
    name: "Seoulcity",
    inLanguage: "en",
    includeSearchAction: false,
  });
  const [organization, website] = data["@graph"];

  assert.equal(organization, SITE_ORGANIZATION);
  assert.equal(website["@id"], "https://seoulcities.net/en/#website");
  assert.equal(website.url, "https://seoulcities.net/en/");
  assert.equal(website.name, "Seoulcity");
  assert.equal(website.inLanguage, "en");
  assert.equal("potentialAction" in website, false);
});

test("organization-only structured data has no website node", () => {
  assert.deepEqual(buildOrganizationStructuredData()["@graph"], [SITE_ORGANIZATION]);
});

test("breadcrumb items are numbered in order with trailing-slash urls", () => {
  const breadcrumbs = buildBreadcrumbList([
    { name: "홈", path: "/" },
    { name: "블로그", path: "/blog" },
    { name: "글", path: "/blog/some-post" },
  ]);

  assert.deepEqual(
    breadcrumbs.itemListElement.map(({ position, name, item }) => [position, name, item]),
    [
      [1, "홈", "https://seoulcities.net/"],
      [2, "블로그", "https://seoulcities.net/blog/"],
      [3, "글", "https://seoulcities.net/blog/some-post/"],
    ],
  );
});
