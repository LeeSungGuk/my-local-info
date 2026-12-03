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

test("a page image replaces the default image in openGraph and twitter", () => {
  const image = { url: "/blog-covers/sample.png?v=abc", width: 1200, height: 630, alt: "커버" };
  const metadata = buildPageMetadata({ title: "글", description: "설명", type: "article", image });

  assert.deepEqual(metadata.openGraph?.images, [image]);
  assert.deepEqual(metadata.twitter?.images, [image]);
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

const UNBALANCED_PAIRS: Record<string, string> = { "(": ")", "[": "]", "<": ">", "〈": "〉", "《": "》", "「": "」", "『": "』", "【": "】" };

function hasUnbalancedBrackets(text: string) {
  const stack: string[] = [];
  for (const char of text) {
    if (char in UNBALANCED_PAIRS) stack.push(UNBALANCED_PAIRS[char]);
    else if (Object.values(UNBALANCED_PAIRS).includes(char) && stack.pop() !== char) return true;
  }
  return stack.length > 0;
}

test("shortened titles cut before a bracket they cannot close", () => {
  const fitted = fitPageTitle("[서초문화재단] 2026서리풀 어울림 콘서트 [바이올리니스트 김지선의 겨울 이야기와 함께하는 가족 음악회]");

  assert.equal(fitted, "[서초문화재단] 2026서리풀 어울림 콘서트…");
  assert.ok(!hasUnbalancedBrackets(fitted));
});

test("shortened titles keep closed brackets and drop the unclosed one", () => {
  const fitted = fitPageTitle(longEventTitle);

  assert.equal(fitted, "[서울시립 북서울미술관] 《보편타당한 당신 ― 심이다은》 전시 연계 워크숍…");
  assert.ok(!hasUnbalancedBrackets(fitted));
});

test("an unclosed bracket near the start is removed instead of emptying the title", () => {
  const fitted = fitPageTitle(`「${"서울 겨울 축제 ".repeat(8)}」`);

  assert.ok(!hasUnbalancedBrackets(fitted), fitted);
  assert.ok(fitted.startsWith("서울 겨울 축제"), fitted);
  assert.ok(withSiteName(fitted).length <= MAX_FULL_TITLE_LENGTH);
});

test("an opening bracket skipped by another pair's closer is not left dangling", () => {
  const crossed = fitPageTitle("[서울 문화재단 기획 《겨울 특별전 ] 서울 시민과 함께하는 겨울 음악회와 전시 해설 프로그램 안내");
  assert.ok(!hasUnbalancedBrackets(crossed), crossed);

  const late = fitPageTitle("서울 시민과 함께하는 겨울 음악회 [서울 문화재단 기획 《겨울 특별전 ] 전시 해설 프로그램 안내");
  assert.equal(late, "서울 시민과 함께하는 겨울 음악회…");
});
