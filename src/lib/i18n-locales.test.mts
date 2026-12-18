import assert from "node:assert/strict";
import test from "node:test";
import { FOREIGN_LOCALES, getSiteName, localizePath, matchBrowserLocale, SITE_LOCALES, splitLocalePath } from "./i18n-locales.ts";
import { SITE_NAME } from "./site-config.ts";

test("site locales keep Korean at the root and foreign languages under their own prefix", () => {
  assert.deepEqual(
    SITE_LOCALES.map(({ code, pathPrefix, langTag }) => [code, pathPrefix, langTag]),
    [
      ["ko", "", "ko"],
      ["en", "en", "en"],
      ["ja", "ja", "ja"],
      ["zh-hans", "zh-hans", "zh-Hans"],
      ["zh-hant", "zh-hant", "zh-Hant"],
    ],
  );
  assert.equal(FOREIGN_LOCALES.some((locale) => locale.code === "ko"), false);
});

test("localizePath and splitLocalePath are inverse for every locale", () => {
  for (const locale of SITE_LOCALES) {
    for (const koreanPath of ["/", "/about/", "/events/seoul-event-1/"]) {
      const localized = localizePath(locale.code, koreanPath);
      assert.deepEqual(splitLocalePath(localized), { localeCode: locale.code, koreanPath });
    }
  }
  assert.equal(localizePath("en", "/about/"), "/en/about/");
  assert.equal(localizePath("ko", "/about/"), "/about/");
});

test("splitLocalePath does not mistake Korean paths that start like a locale", () => {
  assert.deepEqual(splitLocalePath("/events/"), { localeCode: "ko", koreanPath: "/events/" });
  assert.deepEqual(splitLocalePath("/english/"), { localeCode: "ko", koreanPath: "/english/" });
  assert.deepEqual(splitLocalePath("/en"), { localeCode: "en", koreanPath: "/" });
});

test("matchBrowserLocale picks the first available site language", () => {
  const all = SITE_LOCALES.map((locale) => locale.code);
  assert.equal(matchBrowserLocale(["en-US", "ko"], all), "en");
  assert.equal(matchBrowserLocale(["ja-JP"], all), "ja");
  assert.equal(matchBrowserLocale(["zh-CN"], all), "zh-hans");
  assert.equal(matchBrowserLocale(["zh-TW"], all), "zh-hant");
  assert.equal(matchBrowserLocale(["zh-Hant-HK"], all), "zh-hant");
  assert.equal(matchBrowserLocale(["fr-FR", "de"], all), "ko");
  assert.equal(matchBrowserLocale(["en-US", "ja"], ["ko", "ja"]), "ja");
});

test("every language has a fixed site name, and foreign names have no Hangul", () => {
  assert.equal(getSiteName("ko"), SITE_NAME);
  assert.deepEqual(
    FOREIGN_LOCALES.map((locale) => [locale.code, getSiteName(locale.code)]),
    [
      ["en", "Seoulcity"],
      ["ja", "ソウルシティ"],
      ["zh-hans", "Seoulcity"],
      ["zh-hant", "Seoulcity"],
    ],
  );
  for (const locale of FOREIGN_LOCALES) assert.doesNotMatch(locale.siteName, /[\uAC00-\uD7A3]/);
  assert.equal(getSiteName("xx"), SITE_NAME);
});
