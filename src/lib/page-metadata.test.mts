import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_OG_IMAGE,
  MAX_FULL_TITLE_LENGTH,
  buildPageMetadata,
  buildSocialMetadata,
  fitPageTitle,
  withSiteName,
} from "./page-metadata.ts";

const longEventTitle =
  "[서울시립 북서울미술관] 《보편타당한 당신 ― 심이다은》 전시 연계 워크숍 〈이미 세계에서 사라졌을지 몰라도〉 2회차";

test("page metadata carries the page's own title and description into openGraph and twitter", () => {
  const metadata = buildPageMetadata({ title: "서울시 행사·축제", description: "서울 행사 설명" });

  assert.equal(metadata.title, "서울시 행사·축제");
  assert.equal(metadata.description, "서울 행사 설명");
  assert.deepEqual(
    { title: metadata.openGraph?.title, description: metadata.openGraph?.description },
    { title: "서울시 행사·축제 | 서울시티", description: "서울 행사 설명" },
  );
  assert.deepEqual(
    { title: metadata.twitter?.title, description: metadata.twitter?.description },
    { title: "서울시 행사·축제 | 서울시티", description: "서울 행사 설명" },
  );
});

test("social metadata uses the default 1200x630 image with a large twitter card", () => {
  const metadata = buildSocialMetadata({ title: "서울시티", description: "설명", type: "article" });

  assert.equal(metadata.twitter && "card" in metadata.twitter ? metadata.twitter.card : undefined, "summary_large_image");
  assert.deepEqual(metadata.openGraph?.images, [DEFAULT_OG_IMAGE]);
  assert.deepEqual(metadata.twitter?.images, [DEFAULT_OG_IMAGE]);
  assert.equal(metadata.openGraph && "type" in metadata.openGraph ? metadata.openGraph.type : undefined, "article");
  assert.equal(metadata.openGraph?.siteName, "서울시티");
});

test("default og image file exists as a 1200x630 PNG", () => {
  const file = fs.readFileSync(path.join(process.cwd(), "public", DEFAULT_OG_IMAGE.url));

  assert.equal(file.subarray(1, 4).toString("ascii"), "PNG");
  assert.equal(file.readUInt32BE(16), DEFAULT_OG_IMAGE.width);
  assert.equal(file.readUInt32BE(20), DEFAULT_OG_IMAGE.height);
  assert.deepEqual([DEFAULT_OG_IMAGE.width, DEFAULT_OG_IMAGE.height], [1200, 630]);
});

test("short titles stay as written", () => {
  assert.equal(fitPageTitle("소개"), "소개");
  assert.equal(fitPageTitle("  강남구   가이드 "), "강남구 가이드");
});

test("long titles are shortened at a word boundary so the branded title fits 60 characters", () => {
  const fitted = fitPageTitle(longEventTitle);
  const branded = withSiteName(fitted);

  assert.ok(branded.length <= MAX_FULL_TITLE_LENGTH, `${branded.length}자: ${branded}`);
  assert.ok(fitted.endsWith("…"));
  const kept = fitted.slice(0, -1);
  assert.ok(longEventTitle.startsWith(kept));
  assert.equal(longEventTitle[kept.length], " ", "단어 경계에서 자른다");
});

test("titles without spaces are cut by characters and drop a dangling bracket", () => {
  const fitted = fitPageTitle(`${"가".repeat(51)}《나다라마바사》`);

  assert.ok(withSiteName(fitted).length <= MAX_FULL_TITLE_LENGTH);
  assert.equal(fitted, `${"가".repeat(51)}…`);
});
