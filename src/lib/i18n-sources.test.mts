import assert from "node:assert/strict";
import test from "node:test";
import { SEOUL_DISTRICTS } from "./districts.ts";
import { MESSAGES } from "./i18n-messages.ts";
import {
  collectKoreanText,
  districtTranslationSources,
  getTranslationSources,
  homeMapTranslationSources,
  homePageSources,
  privacyTranslationSources,
  searchPageSources,
  situationTranslationSources,
  TRANSLATION_SOURCE_GROUPS,
} from "./i18n-sources.ts";
import { GA_RETENTION } from "./privacy-policy.ts";
import { SEASON_HUB_STATUS_LABELS } from "./season-hubs.ts";

const HANGUL = /[\uAC00-\uD7A3]/;

test("collectKoreanText keeps Korean strings, skips values without Hangul, and skips the given keys", () => {
  const value = { name: "종로구", slug: "jongno", url: "https://example.com", list: ["광화문", 3], keywords: ["경복궁"] };

  assert.deepEqual(collectKoreanText(value), ["종로구", "광화문", "경복궁"]);
  assert.deepEqual(collectKoreanText(value, new Set(["keywords"])), ["종로구", "광화문"]);
});

test("every source group has Korean sources without duplicates", () => {
  for (const { group, sources } of TRANSLATION_SOURCE_GROUPS) {
    const list = sources();
    assert.ok(list.length > 0, group);
    if (group === "messages") continue;
    assert.equal(new Set(list).size, list.length, group);
    for (const source of list) assert.match(source, HANGUL, `${group}: ${source}`);
  }
});

test("the full source list covers every message and data group once", () => {
  const all = getTranslationSources();

  assert.equal(new Set(all).size, all.length);
  for (const text of Object.values(MESSAGES)) assert.ok(all.includes(text), text);
  assert.ok(all.includes(GA_RETENTION));
  for (const label of Object.values(SEASON_HUB_STATUS_LABELS)) assert.ok(all.includes(label), label);
  for (const district of SEOUL_DISTRICTS) assert.ok(all.includes(district.name), district.name);
});

test("home sources hold the situation guides and every district's full and short map names", () => {
  const short = homeMapTranslationSources();
  const home = homePageSources();
  const all = getTranslationSources();

  assert.equal(short.length, SEOUL_DISTRICTS.length);
  assert.ok(short.includes("강남"));
  assert.ok(short.includes("중구"));
  for (const source of [...situationTranslationSources(), ...SEOUL_DISTRICTS.map((district) => district.name), ...short]) {
    assert.ok(home.includes(source), source);
    assert.ok(all.includes(source), source);
  }
  // 검색 화면은 결과가 없을 때 보여 주는 상황별 가이드 이름만 쓴다.
  for (const source of searchPageSources()) assert.ok(home.includes(source), source);
});

test("district sources leave out search keywords that are not shown on the page", () => {
  const sources = new Set(districtTranslationSources());
  const shown = new Set(collectKoreanText(SEOUL_DISTRICTS, new Set(["keywords"])));
  const keywordOnly = SEOUL_DISTRICTS.flatMap((district) => district.guide?.keywords ?? []).filter(
    (keyword) => !shown.has(keyword),
  );

  assert.ok(keywordOnly.length > 0);
  for (const keyword of keywordOnly) assert.equal(sources.has(keyword), false, keyword);
});

test("privacy sources hold the table rows and retention text", () => {
  const sources = privacyTranslationSources();

  assert.ok(sources.includes(GA_RETENTION));
  for (const source of sources) assert.match(source, HANGUL);
});
