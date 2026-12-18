import assert from "node:assert/strict";
import test from "node:test";
import {
  addLanguageVersions,
  buildLocalizedPageMetadata,
  FOREIGN_PAGE_KINDS,
  getForeignPages,
  getIndexedForeignPages,
  getLanguageAlternates,
  getLocaleHomes,
  localizedHref,
  withLanguageAlternates,
} from "./i18n-pages.ts";
import { getDistrictBySlug, getGuidedDistrictBySlug, getGuidedDistricts, SEOUL_DISTRICTS } from "./districts.ts";
import { MESSAGES } from "./i18n-messages.ts";
import {
  districtFoodPageSources,
  districtListPageSources,
  districtPageSources,
  eventOverrideTranslationSources,
  foodPageSources,
  getTranslationSources,
  homePageSources,
  privacyTranslationSources,
  seasonHubPageSources,
  situationTranslationSources,
} from "./i18n-sources.ts";
import {
  benefitCardSourcesById,
  eventCardSourcesById,
  eventSourcesById,
  getItemTranslationGroups,
  postCardSources,
  postPageSources,
} from "./i18n-items.ts";
import { BENEFIT_LIST_PAGES, BLOG_LIST_PAGES, getPageCount } from "./list-pagination.ts";
import { getAllPosts } from "./posts.ts";
import {
  formatHubPeriod,
  getSeasonHubBySlug,
  getSeasonHubCopy,
  getSeasonHubPeriodText,
  getSeasonHubsForEvent,
  getSeasonHubStatuses,
  hasHubDates,
  SEASON_HUB_STATUS_LABELS,
  SEASON_HUBS,
} from "./season-hubs.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";
import { buildPageMetadata, DEFAULT_OG_IMAGE } from "./page-metadata.ts";
import { isForeignKindIndexed, type ForeignIndexPolicy } from "./index-policy-config.ts";
import { LANGUAGE_VERSIONS_META } from "./i18n-targets.ts";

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

test("foreign pages the index policy keeps closed stay out of hreflang and the sitemap, and opening them puts them back", () => {
  const pages = [
    { localeCode: "en", kind: "about", koreanPath: "/about/", path: "/en/about/" },
    { localeCode: "en", kind: "event", koreanPath: "/events/e1/", path: "/en/events/e1/" },
    { localeCode: "ja", kind: "event", koreanPath: "/events/e1/", path: "/ja/events/e1/" },
  ];
  const korean = [{ path: "/about" }, { path: "/events/e1", lastModified: "2026-12-01" }];

  // 기본 설정: 행사 상세 외국어판은 색인하지 않는다.
  const indexed = getIndexedForeignPages(pages);
  assert.deepEqual(indexed.map((page) => page.path), ["/en/about/"]);
  assert.equal(getLanguageAlternates("/events/e1/", indexed), undefined);
  // hreflang은 없고, 언어 메뉴만 읽는 meta에 모든 언어판을 적는다.
  const eventMetadata = withLanguageAlternates({ title: "행사" }, "/events/e1/", indexed, pages);
  assert.equal(eventMetadata.alternates, undefined);
  assert.deepEqual(eventMetadata.other, {
    [LANGUAGE_VERSIONS_META]: '{"ko":"/events/e1/","en":"/en/events/e1/","ja":"/ja/events/e1/"}',
  });
  assert.equal(withLanguageAlternates({ title: "소개" }, "/about/", indexed, pages).other, undefined);
  assert.deepEqual(addLanguageVersions(korean, indexed).map((page) => page.path), ["/about", "/en/about/", "/events/e1"]);

  // 영어 행사 상세만 연 설정: 영어판만 hreflang·사이트맵에 들어간다.
  const englishEvents: ForeignIndexPolicy = { noindexKinds: ["event"], noindexKindsByLocale: { en: [] } };
  const opened = getIndexedForeignPages(pages, (localeCode, kind) => isForeignKindIndexed(localeCode, kind, englishEvents));
  assert.deepEqual(Object.keys(getLanguageAlternates("/events/e1/", opened) ?? {}), ["ko", "en", "x-default"]);
  assert.deepEqual(addLanguageVersions(korean, opened).map((page) => page.path), [
    "/about",
    "/en/about/",
    "/events/e1",
    "/en/events/e1/",
  ]);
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
  // 사이트 이름은 번역하지 않고 언어마다 고정한 이름이다(i18n-locales.ts siteName).
  assert.equal(og.siteName, "Seoulcity");
  assert.equal(og.locale, "en_US");
  assert.equal(og.images?.[0].alt, `[en] ${DEFAULT_OG_IMAGE.alt}`);
  assert.equal((english.twitter as { images?: Array<{ alt: string }> }).images?.[0].alt, `[en] ${DEFAULT_OG_IMAGE.alt}`);
});

test("each district page appears in a language once its own district text is translated", () => {
  const jongno = getDistrictBySlug("jongno")!;
  useFixture({ en: [...CHROME, "district.", "card."] }, { en: districtPageSources(jongno) });

  assert.deepEqual(
    getForeignPages().map((page) => [page.kind, page.path]),
    [["district", "/en/districts/jongno/"]],
  );
});

test("the district list, season hub, and situation pages wait for their own data text", () => {
  const hub = getSeasonHubBySlug("seoul-new-year")!;
  useFixture(
    { en: [...CHROME, "districts.", "district.", "season.", "situation."] },
    { en: [...districtListPageSources(), ...seasonHubPageSources(hub)] },
  );

  assert.deepEqual(
    getForeignPages().map((page) => page.path),
    ["/en/districts/", "/en/seasons/seoul-new-year/"],
  );

  useFixture({ ja: [...CHROME, "situation."] }, { ja: situationTranslationSources() });
  assert.deepEqual(
    getForeignPages().map((page) => page.path),
    ["/ja/situations/kids/", "/ja/situations/rainy-day/", "/ja/situations/free/"],
  );
});

// 허브 페이지 위쪽 상태 칩(진행 전·진행 중·종료)은 다른 허브 카드와 따로 그 허브의 상태 이름을 보인다.
test("a season hub page waits for the status names its own status chip can show", () => {
  const hasEnglishPage = (slug: string, translated: readonly string[]) => {
    process.env.I18N_DATA_DIR = writeTranslationFixture({ en: [...CHROME, "season."] }, { en: translated });
    return getForeignPages().some((page) => page.path === `/en/seasons/${slug}/`);
  };
  for (const slug of ["seoul-lantern-festival", "seokchon-cherry-blossom-festival"]) {
    const hub = getSeasonHubBySlug(slug)!;
    const sources = seasonHubPageSources(hub);
    assert.ok(hasEnglishPage(slug, sources));
    for (const status of getSeasonHubStatuses(hub)) {
      const label = SEASON_HUB_STATUS_LABELS[status];
      assert.ok(sources.includes(label), `${slug} page sources include ${label}`);
      assert.ok(!hasEnglishPage(slug, sources.filter((text) => text !== label)), `no ${slug} English page while "${label}" is untranslated`);
    }
  }
});

test("the Yeouido hub page waits for every field it shows: period memo, last year, comparison tables, and notices", () => {
  const hub = getSeasonHubBySlug("yeouido-spring-flower-festival")!;
  const { period } = hub;
  assert.ok(hasHubDates(period) && !period.confirmed);
  const { memo, remark } = period;
  const lastYear = formatHubPeriod(hub.previousPeriod!);
  const sources = seasonHubPageSources(hub);
  const shown = [
    memo,
    remark!.text,
    hub.previousPeriod!.label,
    lastYear,
    hub.comparison!.currentLabel,
    hub.comparison!.previousLabel,
    ...hub.comparison!.tables.flatMap((table) => [
      table.heading,
      table.footnote?.text ?? "",
      ...(table.kind === "compare"
        ? table.rows.flatMap((row) => [row.label, row.current, row.previous, ...row.sources.map((source) => source.label)])
        : table.rows.flatMap((row) => [row.label, row.text, row.basis ?? "", ...row.sources.map((source) => source.label)])),
    ]),
    ...(["upcoming", "ongoing", "ended"] as const).map((status) => getSeasonHubCopy(hub, status).notice),
  ].filter((text) => /[\uAC00-\uD7A3]/.test(text));
  for (const text of shown) assert.ok(sources.includes(text), `page sources include ${text}`);
  assert.ok(!sources.some((text) => hub.eventSearchTerms!.includes(text)), "search words are not shown, so not translated");

  const hasEnglishPage = (translated: readonly string[]) => {
    process.env.I18N_DATA_DIR = writeTranslationFixture({ en: [...CHROME, "season."] }, { en: translated });
    return getForeignPages().some((page) => page.path === "/en/seasons/yeouido-spring-flower-festival/");
  };
  assert.ok(hasEnglishPage(sources));
  const traffic = hub.comparison!.tables[1];
  assert.ok(traffic.kind === "compare");
  for (const missing of [memo, remark!.text, lastYear, traffic.rows[1].previous, hub.comparison!.tables[2].footnote!.text]) {
    assert.ok(!hasEnglishPage(sources.filter((text) => text !== missing)), `no English page while "${missing}" is untranslated`);
  }
});

test("the Seokchon hub page waits for every field it shows: the period notice, last year, both kinds of tables and their years", () => {
  const hub = getSeasonHubBySlug("seokchon-cherry-blossom-festival")!;
  const { period } = hub;
  assert.ok(!hasHubDates(period));
  const lastYear = formatHubPeriod(hub.previousPeriod!);
  const sources = seasonHubPageSources(hub);
  const [schedule, traffic, , bloom] = hub.comparison!.tables;
  assert.ok(schedule.kind === "compare" && traffic.kind === "info" && bloom.kind === "info");
  const shown = [
    period.text,
    hub.previousPeriod!.label,
    lastYear,
    traffic.basisLabel!,
    ...hub.comparison!.tables.flatMap((table) => [
      table.heading,
      ...(table.kind === "compare"
        ? table.rows.flatMap((row) => [row.label, row.current, row.previous, ...row.sources.map((source) => source.label)])
        : table.rows.flatMap((row) => [row.label, row.text, row.basis ?? "", ...row.sources.map((source) => source.label)])),
    ]),
    getSeasonHubCopy(hub, "upcoming").notice,
  ].filter((text) => /[\uAC00-\uD7A3]/.test(text));
  for (const text of shown) assert.ok(sources.includes(text), `page sources include ${text}`);
  assert.ok(!sources.some((text) => hub.eventSearchTerms!.includes(text)), "search words are not shown, so not translated");

  const hasEnglishPage = (translated: readonly string[]) => {
    process.env.I18N_DATA_DIR = writeTranslationFixture({ en: [...CHROME, "season."] }, { en: translated });
    return getForeignPages().some((page) => page.path === "/en/seasons/seokchon-cherry-blossom-festival/");
  };
  assert.ok(hasEnglishPage(sources));
  for (const missing of [period.text, lastYear, traffic.basisLabel!, traffic.rows[1].basis!, bloom.rows[0].text, schedule.rows[0].previous]) {
    assert.ok(!hasEnglishPage(sources.filter((text) => text !== missing)), `no English page while "${missing}" is untranslated`);
  }
});

test("the cherry blossom spots hub page waits for its facts heading, its spots, the note under them and the period notice", () => {
  const hub = getSeasonHubBySlug("seoul-cherry-blossom")!;
  const sources = seasonHubPageSources(hub);
  const [firstSpot] = hub.spots!.items;
  const shown = [
    hub.factsHeading!,
    getSeasonHubPeriodText(hub.period),
    hub.spots!.heading,
    hub.spots!.footnote!.text,
    ...hub.facts.flatMap((fact) => [fact.label, fact.text]),
    ...hub.spots!.items.flatMap((spot) => [spot.name, spot.text, ...spot.sources.map((source) => source.label)]),
    getSeasonHubCopy(hub, "upcoming").notice,
  ];
  for (const text of shown) assert.ok(sources.includes(text), `page sources include ${text}`);
  // 장소가 있는 20개 구의 이름도 장소마다 구 페이지 링크로 보인다.
  assert.ok(sources.includes("도봉구") && sources.includes("서초구"));

  const hasEnglishPage = (translated: readonly string[]) => {
    process.env.I18N_DATA_DIR = writeTranslationFixture({ en: [...CHROME, "season."] }, { en: translated });
    return getForeignPages().some((page) => page.path === "/en/seasons/seoul-cherry-blossom/");
  };
  assert.ok(hasEnglishPage(sources));
  for (const missing of [hub.factsHeading!, hub.spots!.footnote!.text, firstSpot.text, getSeasonHubPeriodText(hub.period)]) {
    assert.ok(!hasEnglishPage(sources.filter((text) => text !== missing)), `no English page while "${missing}" is untranslated`);
  }
});

test("the event list waits for its page text and at least one translated event card", () => {
  const firstCard = [...eventCardSourcesById().values()][0];
  // 카드가 번역된 행사가 없으면 빈 목록이 되므로 만들지 않는다.
  useFixture({ ja: [...CHROME, "events.", "card."] });
  assert.equal(getForeignPages().some((page) => page.kind === "events"), false);

  useFixture({ ja: [...CHROME, "events.", "card."] }, { ja: firstCard });
  assert.deepEqual(
    getForeignPages().filter((page) => page.kind === "events").map((page) => page.path),
    ["/ja/events/"],
  );
});

test("an event page appears in a language once that event's own text and source names are translated", () => {
  const [eventId, sources] =
    [...eventSourcesById()].find(([id]) => getSeasonHubsForEvent(id).length > 0 && eventOverrideTranslationSources(id).length > 0) ?? [];
  assert.ok(eventId && sources, "a visible event linked to a season hub, with an official value override");
  useFixture({ en: [...CHROME, "event.", "card."] }, { en: sources });
  assert.deepEqual(getForeignPages().filter((page) => page.kind === "event"), []);

  // 시즌 허브 카드는 번역된 카드만 보이므로 허브 이름이 없어도 페이지는 생긴다.
  useFixture({ en: [...CHROME, "event.", "card."] }, { en: [...sources, ...eventOverrideTranslationSources(eventId)] });
  assert.deepEqual(
    getForeignPages().filter((page) => page.kind === "event").map((page) => page.path),
    [`/en/events/${eventId}/`],
  );
});

// 새 허브를 열면 그 허브 카드를 보이는 페이지(행사 목록, 행사 상세, 구, 다른 허브)가 많다.
// 카드 글의 번역이 아직 없어도 그 페이지의 외국어판은 그대로 만들고, 카드만 숨긴다(SeasonHubLinks, i18n-view.ts).
test("an untranslated season hub card does not keep a page from appearing in a language", () => {
  const newHubs = ["yeouido-spring-flower-festival", "seokchon-cherry-blossom-festival", "seoul-cherry-blossom"].map(
    (slug) => getSeasonHubBySlug(slug)!,
  );
  const cardTexts = new Set(
    newHubs.flatMap((hub) => [hub.name, ...(hasHubDates(hub.period) ? (hub.period.confirmed ? [] : [hub.period.memo]) : [hub.period.text])]),
  );
  const withoutNewCards = (sources: readonly string[]) => sources.filter((text) => !cardTexts.has(text));

  const yeongdeungpo = getDistrictBySlug("yeongdeungpo")!;
  useFixture({ en: [...CHROME, "district.", "card."] }, { en: withoutNewCards(districtPageSources(yeongdeungpo)) });
  assert.deepEqual(
    getForeignPages().map((page) => page.path),
    ["/en/districts/yeongdeungpo/"],
  );

  const lantern = getSeasonHubBySlug("seoul-lantern-festival")!;
  useFixture({ en: [...CHROME, "season."] }, { en: withoutNewCards(seasonHubPageSources(lantern)) });
  assert.deepEqual(
    getForeignPages().map((page) => page.path),
    ["/en/seasons/seoul-lantern-festival/"],
  );

  const firstCard = [...eventCardSourcesById().values()][0];
  useFixture({ ja: [...CHROME, "events.", "card."] }, { ja: firstCard });
  assert.deepEqual(
    getForeignPages().filter((page) => page.kind === "events").map((page) => page.path),
    ["/ja/events/"],
  );

  const eventId = "seoul-event-149167";
  const eventSources = eventSourcesById().get(eventId);
  assert.ok(eventSources && getSeasonHubsForEvent(eventId).some((hub) => newHubs.includes(hub)), "서울달 links the Yeouido hub");
  useFixture({ en: [...CHROME, "event.", "card."] }, { en: [...eventSources, ...eventOverrideTranslationSources(eventId)] });
  assert.deepEqual(
    getForeignPages().filter((page) => page.kind === "event").map((page) => page.path),
    [`/en/events/${eventId}/`],
  );
});

test("benefit list pages in a language follow the number of translated benefits", () => {
  // 번역된 혜택이 없으면 빈 목록이 되므로 만들지 않는다(한글이 없는 혜택이 있으면 그 혜택만으로 1쪽이 생긴다).
  useFixture({ "zh-hant": [...CHROME, "benefits.", "list.", "card."] });
  const untranslated = [...benefitCardSourcesById().values()].filter((sources) => sources.length === 0).length;
  assert.equal(getForeignPages().some((page) => page.kind === "benefits"), untranslated > 0);

  const translated = [...benefitCardSourcesById().values()].slice(0, 30).flat();
  useFixture({ "zh-hant": [...CHROME, "benefits.", "list.", "card."] }, { "zh-hant": translated });
  const paths = getForeignPages().filter((page) => page.kind === "benefits").map((page) => page.path);
  // 앞 30개 혜택만 번역하면 24개씩 2쪽이다(같은 원문을 쓰는 다른 혜택이 있으면 더 늘 수 있다).
  assert.deepEqual(paths.slice(0, 2), ["/zh-hant/benefits/", "/zh-hant/benefits/page/2/"]);
  assert.ok(paths.length < getPageCount(BENEFIT_LIST_PAGES, benefitCardSourcesById().size));
  assert.ok(paths.every((path, index) => index === 0 || path === `/zh-hant/benefits/page/${index + 1}/`));
});

test("every page's text is in the translation tool's source list, so a full translation makes every page", () => {
  const itemSources = getItemTranslationGroups().flatMap((group) => group.items.flatMap((item) => item.sources));
  const toolSources = new Set([...Object.values(MESSAGES), ...getTranslationSources(), ...itemSources]);
  for (const kind of FOREIGN_PAGE_KINDS) {
    for (const koreanPath of kind.koreanPaths()) {
      const missing = [...(kind.sources?.() ?? []), ...(kind.pathSources?.(koreanPath) ?? [])].filter(
        (source) => !toolSources.has(source),
      );
      assert.deepEqual(missing, [], `${kind.kind} ${koreanPath}`);
      assert.match(koreanPath, /^\/(.+\/)?$/);
    }
  }

  useFixture({ en: [""] }, { en: [...getTranslationSources(), ...itemSources] });
  const benefitPages = getPageCount(BENEFIT_LIST_PAGES, benefitCardSourcesById().size);
  const posts = getAllPosts().length;
  const blogPages = getPageCount(BLOG_LIST_PAGES, posts);
  const foodPages = 1 + getGuidedDistricts().length;
  // 홈·통합 검색
  const homeAndSearch = 2;
  const expected =
    5 +
    1 +
    SEOUL_DISTRICTS.length +
    SEASON_HUBS.length +
    3 +
    1 +
    eventSourcesById().size +
    benefitPages +
    blogPages +
    posts +
    foodPages +
    homeAndSearch;
  assert.equal(getForeignPages().length, expected);
  assert.equal(new Set(getForeignPages().map((page) => page.path)).size, expected);
});

test("blog list pages are cut by the number of posts whose card text is translated, and a post page needs its body", () => {
  const posts = getAllPosts();
  const cards = posts.slice(0, 30).flatMap(postCardSources);
  useFixture({ en: [...CHROME, "blog.", "list."] }, { en: [...cards, ...postPageSources(posts[0])] });
  const pages = getForeignPages();

  // 앞 30개 글의 카드만 번역하면 24개씩 2쪽이다(같은 원문을 쓰는 다른 글이 있으면 더 늘 수 있다).
  const listPaths = pages.filter((page) => page.kind === "blog").map((page) => page.path);
  assert.deepEqual(listPaths.slice(0, 2), ["/en/blog/", "/en/blog/page/2/"]);
  assert.ok(listPaths.length < getPageCount(BLOG_LIST_PAGES, posts.length));
  // 글 페이지는 본문까지 번역된 글만 있다.
  assert.deepEqual(
    pages.filter((page) => page.kind === "post").map((page) => page.path),
    [`/en/blog/${posts[0].slug}/`],
  );

  useFixture({ en: [...CHROME, "blog.", "list."] });
  assert.deepEqual(getForeignPages(), []);
});

test("foreign blog posts are noindex by default, so they have no hreflang and only the language menu meta", () => {
  const post = getAllPosts()[0];
  useFixture({ en: [...CHROME, "blog.", "list."] }, { en: [...postCardSources(post), ...postPageSources(post)] });
  const pages = getForeignPages();
  const koreanPath = `/blog/${post.slug}/`;

  assert.deepEqual(pages.map((page) => page.kind), ["blog", "post"]);
  assert.deepEqual(getIndexedForeignPages(pages).map((page) => page.kind), ["blog"]);
  assert.equal(getLanguageAlternates(koreanPath), undefined);
  const metadata = buildLocalizedPageMetadata("ko", koreanPath, { title: "글", description: "요약" });
  assert.equal(metadata.alternates?.languages, undefined);
  assert.deepEqual(metadata.other, { [LANGUAGE_VERSIONS_META]: `{"ko":"${koreanPath}","en":"/en${koreanPath}"}` });
  assert.deepEqual(Object.keys(getLanguageAlternates("/blog/") ?? {}), ["ko", "en", "x-default"]);
});

test("the food page waits for the food guides and district names, and a district food page for its own district text", () => {
  const jongno = getGuidedDistrictBySlug("jongno");
  assert.ok(jongno);
  assert.ok(foodPageSources().includes("강동구"));
  assert.ok(districtFoodPageSources(jongno).includes(jongno.guide.summary));

  useFixture({ en: [...CHROME, "food."] }, { en: districtFoodPageSources(jongno) });
  assert.deepEqual(getForeignPages().map((page) => page.path), ["/en/districts/jongno/food/"]);

  useFixture({ en: [...CHROME, "food."] }, { en: foodPageSources() });
  assert.deepEqual(getForeignPages().map((page) => page.path), ["/en/food/"]);
  assert.equal(localizedHref("en", "/food#district-guides"), "/en/food/#district-guides");
  assert.equal(localizedHref("en", "/districts/jongno/food"), "/districts/jongno/food");
});

test("the home needs home, search and card text with the situation guides and district names, and brings the search page", () => {
  const prefixes = [...CHROME, "home.", "search.", "card."];
  useFixture({ en: prefixes }, { en: homePageSources() });
  const pages = getForeignPages();

  assert.deepEqual(
    pages.map((page) => [page.kind, page.path]),
    [
      ["home", "/en/"],
      ["search", "/en/search/"],
    ],
  );
  assert.equal(getLocaleHomes(pages).en, "/en/");
  assert.equal(localizedHref("en", "/search?q=kids", pages), "/en/search/?q=kids");
  // 홈은 색인하고 사이트맵에 언어판이 붙는다. 통합 검색은 한국어판처럼 사이트맵에 없다.
  assert.deepEqual(
    addLanguageVersions([{ path: "/" }, { path: "/about" }], getIndexedForeignPages(pages)).map((page) => page.path),
    ["/", "/en/", "/about"],
  );
  assert.equal(getLanguageAlternates("/", getIndexedForeignPages(pages))?.en, "https://seoulcities.net/en/");

  // 구 지도의 짧은 구 이름 하나가 번역되지 않으면 홈은 없고 통합 검색만 있다.
  useFixture({ en: prefixes }, { en: homePageSources().filter((source) => source !== "강남") });
  assert.deepEqual(
    getForeignPages().map((page) => page.kind),
    ["search"],
  );
  assert.equal(getLocaleHomes().en, null);
});
