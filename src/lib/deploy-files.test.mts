import assert from "node:assert/strict";
import test from "node:test";
import { DEPLOY_FILES, rscFilesLevel, siteLinkKind, withTrailingSlash } from "./deploy-files.ts";

const SETTINGS = { korean: "full", koreanBenefitDetail: "html", foreign: "navigation" } as const;

test("deploy file limit stays at 90% of the Cloudflare Pages Free limit", () => {
  assert.equal(DEPLOY_FILES.maxFiles, 18_000);
});

test("rscFilesLevel separates Korean pages, Korean benefit details, and foreign pages", () => {
  assert.equal(rscFilesLevel("/", SETTINGS), "full");
  assert.equal(rscFilesLevel("/events/seoul-event-1", SETTINGS), "full");
  assert.equal(rscFilesLevel("/benefits/gov-benefit-1/", SETTINGS), "html");
  assert.equal(rscFilesLevel("/benefits/", SETTINGS), "full");
  assert.equal(rscFilesLevel("/benefits/page/2/", SETTINGS), "full");
  assert.equal(rscFilesLevel("/en/", SETTINGS), "navigation");
  assert.equal(rscFilesLevel("/zh-hant/about/?x=1#top", SETTINGS), "navigation");
  assert.equal(rscFilesLevel("/#situations", SETTINGS), "full");
  assert.equal(rscFilesLevel("/search?q=%EA%B0%95%EB%82%A8", SETTINGS), "full");
});

test("rscFilesLevel ignores links that leave the site", () => {
  assert.equal(rscFilesLevel("https://data.seoul.go.kr", SETTINGS), undefined);
  assert.equal(rscFilesLevel("//example.com/a", SETTINGS), undefined);
  assert.equal(rscFilesLevel("mailto:help@example.com", SETTINGS), undefined);
});

test("siteLinkKind turns off prefetch or uses a plain link by the target's .txt level", () => {
  const settings = { korean: "navigation", koreanBenefitDetail: "navigation", foreign: "html" } as const;
  assert.equal(siteLinkKind("/events/", "/", settings), "link-no-prefetch");
  assert.equal(siteLinkKind("/benefits/gov-benefit-1/", "/benefits/", settings), "link-no-prefetch");
  assert.equal(siteLinkKind("/en/about/", "/en/", settings), "anchor");
  assert.equal(siteLinkKind("/events/", "/", SETTINGS), "link");
  assert.equal(siteLinkKind("/benefits/gov-benefit-1/", "/", SETTINGS), "anchor");
});

test("siteLinkKind uses a plain link between Korean and foreign pages because their root layouts differ", () => {
  assert.equal(siteLinkKind("/en/about/", "/about/", SETTINGS), "anchor");
  assert.equal(siteLinkKind("/events/", "/en/about/", SETTINGS), "anchor");
  assert.equal(siteLinkKind("/", "/ja", SETTINGS), "anchor");
  assert.equal(siteLinkKind("/ja/about/", "/en/about/", SETTINGS), "link-no-prefetch");
});

test("siteLinkKind leaves links outside the site and in-page links to Next", () => {
  assert.equal(siteLinkKind("https://data.seoul.go.kr", "/en/about/", SETTINGS), "link");
  assert.equal(siteLinkKind("#top", "/en/about/", SETTINGS), "link");
});

test("withTrailingSlash matches trailingSlash: true for plain links", () => {
  assert.equal(withTrailingSlash("/events"), "/events/");
  assert.equal(withTrailingSlash("/events/"), "/events/");
  assert.equal(withTrailingSlash("/search?q=%EA%B0%95%EB%82%A8"), "/search/?q=%EA%B0%95%EB%82%A8");
  assert.equal(withTrailingSlash("/#situations"), "/#situations");
  assert.equal(withTrailingSlash("/en#top"), "/en/#top");
  assert.equal(withTrailingSlash("/rss.xml"), "/rss.xml");
  assert.equal(withTrailingSlash("https://data.go.kr"), "https://data.go.kr");
  assert.equal(withTrailingSlash("mailto:help@example.com"), "mailto:help@example.com");
});
