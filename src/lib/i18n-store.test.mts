import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { MESSAGES } from "./i18n-messages.ts";
import { readFileSync } from "node:fs";
import {
  getSourceTranslator,
  getTranslator,
  readTranslationFile,
  readTranslations,
  sourceKey,
  writeTranslationFile,
} from "./i18n-store.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";

test("sourceKey is a stable 16-character hash of the source text", () => {
  assert.equal(sourceKey("홈"), sourceKey("홈"));
  assert.notEqual(sourceKey("홈"), sourceKey("홈 "));
  assert.match(sourceKey("홈"), /^[0-9a-f]{16}$/);
});

test("readTranslations keeps only entries whose source still matches the key", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-store-"));
  writeFileSync(
    path.join(dir, "en.json"),
    JSON.stringify({
      entries: {
        [sourceKey("홈")]: { source: "홈", text: "Home" },
        [sourceKey("블로그")]: { source: "블로그(바뀜)", text: "Blog" },
        [sourceKey("소개")]: { source: "소개", text: "  " },
      },
    }),
  );

  const translations = readTranslations("en", dir);

  assert.deepEqual([...translations.values()], ["Home"]);
  assert.equal(readTranslations("ja", dir).size, 0);
});

test("getTranslator returns Korean for ko and falls back to Korean for missing translations", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture({ en: ["nav."] });

  assert.equal(getTranslator("ko")("nav.home"), MESSAGES["nav.home"]);
  assert.equal(getTranslator("en")("nav.home"), `[en] ${MESSAGES["nav.home"]}`);
  assert.equal(getTranslator("en")("about.heading"), MESSAGES["about.heading"]);
});

test("getSourceTranslator translates data text by its Korean source and keeps untranslated text", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture({}, { en: ["종로구"] });

  assert.equal(getSourceTranslator("en")("종로구"), "[en] 종로구");
  assert.equal(getSourceTranslator("en")("마포구"), "마포구");
  assert.equal(getSourceTranslator("ko")("종로구"), "종로구");
});

test("a broken translation file counts as no translations instead of stopping the build", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-store-"));
  writeFileSync(path.join(dir, "en.json"), "{ not json");
  t.mock.method(console, "warn", () => {});

  assert.equal(readTranslations("en", dir).size, 0);
  assert.deepEqual(readTranslationFile("en", dir), { entries: {}, failed: {} });
});

test("writeTranslationFile sorts keys, keeps failures only when there are some, and refreshes the cache", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-store-"));
  assert.equal(readTranslations("ja", dir).size, 0);

  writeTranslationFile(
    "ja",
    {
      entries: {
        [sourceKey("홈")]: { source: "홈", text: "ホーム" },
        [sourceKey("블로그")]: { source: "블로그", text: "ブログ" },
      },
      failed: {},
    },
    dir,
  );

  const saved = JSON.parse(readFileSync(path.join(dir, "ja.json"), "utf8"));
  assert.deepEqual(Object.keys(saved.entries), [sourceKey("홈"), sourceKey("블로그")].sort());
  assert.equal("failed" in saved, false);
  assert.equal(readTranslations("ja", dir).get(sourceKey("홈")), "ホーム");

  writeTranslationFile(
    "ja",
    { entries: {}, failed: { [sourceKey("옛 글")]: { source: "옛 글", problems: ["숫자"], failedOn: "2026-12-18" } } },
    dir,
  );
  assert.equal(readTranslations("ja", dir).size, 0);
  assert.deepEqual(Object.keys(readTranslationFile("ja", dir).failed), [sourceKey("옛 글")]);
});

// 일괄 번역의 중간 저장은 번역하는 동안 이 파일을 git add한다. 임시 파일에 쓴 뒤 바꿔 끼우므로 쓰다 만 JSON을 볼 일이 없다.
test("writeTranslationFile writes a temporary file and swaps it in, so a failed write leaves the old file whole", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-store-"));
  writeTranslationFile("en", { entries: { [sourceKey("홈")]: { source: "홈", text: "Home" } } }, dir);
  const before = readFileSync(path.join(dir, "en.json"), "utf8");
  assert.equal(existsSync(path.join(dir, "en.json.tmp")), false);

  // 임시 파일 자리를 막아 쓰기를 실패시킨다. 번역 파일은 그대로다.
  mkdirSync(path.join(dir, "en.json.tmp"));
  assert.throws(() => writeTranslationFile("en", { entries: {} }, dir));
  assert.equal(readFileSync(path.join(dir, "en.json"), "utf8"), before);
});
