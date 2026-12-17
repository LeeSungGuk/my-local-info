import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { MESSAGES } from "./i18n-messages.ts";
import { getSourceTranslator, getTranslator, readTranslations, sourceKey } from "./i18n-store.ts";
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
