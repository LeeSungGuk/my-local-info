import assert from "node:assert/strict";
import test from "node:test";
import { readAlternateLinks, resolveLocaleTargets, toSitePath } from "./i18n-targets.ts";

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
