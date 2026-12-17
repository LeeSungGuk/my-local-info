import assert from "node:assert/strict";
import test from "node:test";
import {
  LANGUAGE_VERSIONS_META,
  languageVersionsMeta,
  parseLanguageVersions,
  readAlternateLinks,
  resolveLocaleTargets,
  toSitePath,
} from "./i18n-targets.ts";

test("toSitePath keeps only the path and query of absolute site URLs", () => {
  assert.equal(toSitePath("https://seoulcities.net/en/about/"), "/en/about/");
  assert.equal(toSitePath("https://seoulcities.net/search/?q=a"), "/search/?q=a");
  assert.equal(toSitePath("/ja/"), "/ja/");
});

test("resolveLocaleTargets prefers the same page, then the language home, then nothing", () => {
  const targets = resolveLocaleTargets(
    { ko: "https://seoulcities.net/about/", en: "https://seoulcities.net/en/about/" },
    { ko: "/", en: "/en/", ja: "/ja/", "zh-hans": null, "zh-hant": null },
  );

  assert.deepEqual(targets, { ko: "/about/", en: "/en/about/", ja: "/ja/", "zh-hans": null, "zh-hant": null });
});

test("readAlternateLinks reads hreflang links and skips x-default", () => {
  const links = [
    { hreflang: "ko", href: "https://seoulcities.net/about/" },
    { hreflang: "en", href: "https://seoulcities.net/en/about/" },
    { hreflang: "x-default", href: "https://seoulcities.net/about/" },
  ];
  const root = {
    querySelectorAll: () => links.map((link) => ({ getAttribute: (name: string) => link[name as "hreflang" | "href"] })),
  } as unknown as Pick<Document, "querySelectorAll">;

  assert.deepEqual(readAlternateLinks(root), {
    ko: "https://seoulcities.net/about/",
    en: "https://seoulcities.net/en/about/",
  });
});

test("the menu-only language versions meta keeps noindex language versions reachable from the language menu", () => {
  const meta = languageVersionsMeta({
    ko: "https://seoulcities.net/events/e1/",
    en: "https://seoulcities.net/en/events/e1/",
    "x-default": "https://seoulcities.net/events/e1/",
  });
  assert.deepEqual(meta, { [LANGUAGE_VERSIONS_META]: '{"ko":"/events/e1/","en":"/en/events/e1/"}' });

  const root = {
    querySelectorAll: (selector: string) =>
      selector.startsWith("meta") ? [{ getAttribute: () => meta[LANGUAGE_VERSIONS_META] }] : [],
  } as unknown as Pick<Document, "querySelectorAll">;
  const homes = { ko: "/", en: null, ja: null, "zh-hans": null, "zh-hant": null };
  assert.deepEqual(resolveLocaleTargets(readAlternateLinks(root), homes), {
    ko: "/events/e1/",
    en: "/en/events/e1/",
    ja: null,
    "zh-hans": null,
    "zh-hant": null,
  });
  assert.deepEqual(parseLanguageVersions("not json"), {});
  assert.deepEqual(parseLanguageVersions('{"en":1}'), {});
});
