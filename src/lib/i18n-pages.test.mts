import assert from "node:assert/strict";
import test from "node:test";
import {
  addLanguageVersions,
  buildLocalizedPageMetadata,
  getForeignPages,
  getLanguageAlternates,
  getLocaleHomes,
  localizedHref,
  withLanguageAlternates,
} from "./i18n-pages.ts";
import { privacyTranslationSources } from "./i18n-sources.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";
import { buildPageMetadata, DEFAULT_OG_IMAGE } from "./page-metadata.ts";

const CHROME = ["site.", "chrome.", "nav.", "footer.", "language."];

function useFixture(locales: Record<string, readonly string[]>, sources: Record<string, readonly string[]> = {}) {
  process.env.I18N_DATA_DIR = writeTranslationFixture(locales, sources);
}

test("no translations means no foreign pages, alternates, or sitemap changes", () => {
  useFixture({});
  const pages = getForeignPages();
  const sitemap = [{ path: "/about" }, { path: "/events/a", lastModified: "2026-12-01" }];

  assert.deepEqual(pages, []);
  assert.equal(getLanguageAlternates("/about/", pages), undefined);
  assert.equal(addLanguageVersions(sitemap, pages), sitemap);
  assert.deepEqual(withLanguageAlternates({ title: "소개" }, "/about/", pages), { title: "소개" });
});

test("a page exists in a language only when the shared chrome and the page text are both translated", () => {
  useFixture({ en: [...CHROME, "about."], ja: ["about."], "zh-hans": CHROME });

  assert.deepEqual(getForeignPages(), [{ localeCode: "en", kind: "about", koreanPath: "/about/", path: "/en/about/" }]);
});

test("contact, disclosure, and notice pages appear in a language once their page text is translated", () => {
  useFixture({ en: [...CHROME, "contact.", "disclosure.", "notice."] });

  assert.deepEqual(
    getForeignPages().map((page) => [page.kind, page.path]),
    [
      ["contact", "/en/contact/"],
      ["disclosure", "/en/disclosure/"],
      ["notice", "/en/notice/"],
    ],
  );
});

test("the privacy page also waits for its policy table text", () => {
  useFixture({ en: [...CHROME, "privacy."], ja: [...CHROME, "privacy."] }, { ja: privacyTranslationSources() });

  assert.deepEqual(
    getForeignPages().map((page) => page.path),
    ["/ja/privacy/"],
  );
});

test("alternates list Korean, ready languages in site order, and x-default", () => {
  useFixture({ en: [...CHROME, "about."], "zh-hant": [...CHROME, "about."] });
  const pages = getForeignPages();

  assert.deepEqual(getLanguageAlternates("/about/", pages), {
    ko: "https://seoulcities.net/about/",
    en: "https://seoulcities.net/en/about/",
    "zh-Hant": "https://seoulcities.net/zh-hant/about/",
    "x-default": "https://seoulcities.net/about/",
  });
  assert.deepEqual(withLanguageAlternates({ title: "소개" }, "/about/", pages).alternates, {
    canonical: "./",
    languages: getLanguageAlternates("/about/", pages),
  });
});

test("sitemap gets the foreign version right after its Korean page with the same alternates", () => {
  useFixture({ en: [...CHROME, "about."] });
  const pages = getForeignPages();

  const korean: Array<{ path: string; lastModified?: string; alternates?: Record<string, string> }> = [
    { path: "/" },
    { path: "/about", lastModified: "2026-12-01" },
  ];
  const sitemap = addLanguageVersions(korean, pages);

  assert.deepEqual(
    sitemap.map(({ path, lastModified, alternates }) => [path, lastModified, Object.keys(alternates ?? {})]),
    [
      ["/", undefined, []],
      ["/about", "2026-12-01", ["ko", "en", "x-default"]],
      ["/en/about/", "2026-12-01", ["ko", "en", "x-default"]],
    ],
  );
});

test("localizedHref uses the foreign page when it exists and keeps Korean otherwise", () => {
  useFixture({ en: [...CHROME, "about."] });
  const pages = getForeignPages();

  assert.equal(localizedHref("en", "/about", pages), "/en/about/");
  assert.equal(localizedHref("en", "/about/#purpose", pages), "/en/about/#purpose");
  assert.equal(localizedHref("en", "/events", pages), "/events");
  assert.equal(localizedHref("en", "/#situations", pages), "/#situations");
  assert.equal(localizedHref("ko", "/about", pages), "/about");
  assert.deepEqual(getLocaleHomes(pages), { ko: "/", en: null, ja: null, "zh-hans": null, "zh-hant": null });
});

test("localized page metadata keeps Korean as is and localizes the foreign site name, og:locale, and image alt", () => {
  useFixture({ en: [...CHROME, "about."] });
  const pages = getForeignPages();
  const input = { title: "소개", description: "설명" };

  const korean = buildLocalizedPageMetadata("ko", "/about/", input, pages);
  assert.deepEqual({ ...korean, alternates: undefined }, { ...buildPageMetadata(input), alternates: undefined });
  assert.deepEqual(Object.keys(korean.alternates?.languages ?? {}), ["ko", "en", "x-default"]);

  const english = buildLocalizedPageMetadata("en", "/about/", input, pages);
  const og = english.openGraph as { siteName?: string; locale?: string; images?: Array<{ alt: string }> };
  assert.equal(og.siteName, "[en] 서울시티");
  assert.equal(og.locale, "en_US");
  assert.equal(og.images?.[0].alt, `[en] ${DEFAULT_OG_IMAGE.alt}`);
  assert.equal((english.twitter as { images?: Array<{ alt: string }> }).images?.[0].alt, `[en] ${DEFAULT_OG_IMAGE.alt}`);
});
