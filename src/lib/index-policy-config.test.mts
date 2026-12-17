import assert from "node:assert/strict";
import test from "node:test";
import { FOREIGN_INDEX_POLICY, isForeignKindIndexed, NOINDEX_ROBOTS, withNoindex } from "./index-policy-config.ts";
import { FOREIGN_LOCALES } from "./i18n-locales.ts";
import { LANGUAGE_VERSIONS_META } from "./i18n-targets.ts";

test("foreign event and blog post pages start closed to indexing in every language, and other kinds follow the Korean page", () => {
  for (const locale of FOREIGN_LOCALES) {
    assert.equal(isForeignKindIndexed(locale.code, "event"), false);
    assert.equal(isForeignKindIndexed(locale.code, "post"), false);
    for (const kind of ["events", "district", "blog", "food", "district-food", "home", "search"]) {
      assert.equal(isForeignKindIndexed(locale.code, kind), true, kind);
    }
  }
  assert.deepEqual(FOREIGN_INDEX_POLICY.noindexKindsByLocale, {});
});

test("a language listed on its own uses its own closed kinds instead of the shared list", () => {
  const policy = { noindexKinds: ["event"], noindexKindsByLocale: { en: [], ja: ["event", "district"] } };

  assert.equal(isForeignKindIndexed("en", "event", policy), true);
  assert.equal(isForeignKindIndexed("ja", "district", policy), false);
  assert.equal(isForeignKindIndexed("zh-hans", "event", policy), false);
});

test("withNoindex sets noindex, keeps the canonical, and moves the language alternates to the menu-only meta", () => {
  const languages = { ko: "https://seoulcities.net/districts/gangdong/", en: "https://seoulcities.net/en/districts/gangdong/" };
  const metadata = { title: "강동구", alternates: { canonical: "./", languages } };

  assert.deepEqual(withNoindex(metadata), {
    title: "강동구",
    robots: NOINDEX_ROBOTS,
    alternates: { canonical: "./" },
    other: { [LANGUAGE_VERSIONS_META]: '{"ko":"/districts/gangdong/","en":"/en/districts/gangdong/"}' },
  });
  assert.deepEqual(withNoindex({ title: "검색" }), { title: "검색", robots: NOINDEX_ROBOTS });
});
