import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDistrictMapEntries,
  filterByDistrict,
  getDistrictLinks,
  getMetricStep,
  hyphenateRomanizedName,
  isSeoulWideBenefit,
  selectsTileInsteadOfNavigating,
  summarizeEventsByDistrict,
  type DistrictMapEntry,
  type DistrictMapEvent,
} from "./district-map.ts";
import { SEOUL_DISTRICTS } from "./districts.ts";
import { filterVisibleEvents } from "./event-visibility.ts";
import { getFoodDistrictOverviews } from "./food.ts";

function makeEvent(overrides: Partial<DistrictMapEvent>): DistrictMapEvent {
  return {
    id: overrides.id ?? "event",
    title: overrides.title ?? "행사",
    district: overrides.district ?? "종로구",
    venue: overrides.venue ?? "장소",
    startDate: overrides.startDate ?? "2026-10-30",
    endDate: overrides.endDate ?? "2026-10-30",
    isFree: overrides.isFree ?? false,
  };
}

function makeEntry(overrides: Partial<DistrictMapEntry>): DistrictMapEntry {
  return {
    name: overrides.name ?? "종로구",
    slug: overrides.slug ?? "jongno",
    row: overrides.row ?? 2,
    col: overrides.col ?? 3,
    hasGuide: overrides.hasGuide ?? false,
    benefitCount: overrides.benefitCount ?? 0,
    food: overrides.food ?? { href: "/districts/jongno/food", isExternal: false, placeCount: 12 },
  };
}

test("district entries count district benefits only and keep food links", () => {
  const entries = buildDistrictMapEntries({
    districts: SEOUL_DISTRICTS,
    benefits: [
      { district: "종로구" },
      { district: "종로구" },
      { district: "서울특별시" },
      { district: "관악구" },
    ],
    foodOverviews: SEOUL_DISTRICTS.map(({ name }) => ({
      name,
      href: name === "종로구" ? "/districts/jongno/food" : `https://map.kakao.com/?q=${name}`,
      linkType: name === "종로구" ? ("guide" as const) : ("map" as const),
      placeCount: 12,
    })),
  });
  const byName = new Map(entries.map((entry) => [entry.name, entry]));

  assert.equal(entries.length, 25);
  assert.equal(byName.get("종로구")?.benefitCount, 2);
  assert.equal(byName.get("종로구")?.slug, "jongno");
  assert.equal(byName.get("종로구")?.hasGuide, true);
  assert.deepEqual(byName.get("종로구")?.food, { href: "/districts/jongno/food", isExternal: false, placeCount: 12 });
  assert.equal(byName.get("관악구")?.benefitCount, 1);
  assert.equal(byName.get("관악구")?.slug, "gwanak");
  assert.equal(byName.get("관악구")?.hasGuide, false);
  assert.equal(byName.get("관악구")?.food.isExternal, true);
  assert.equal(byName.get("강남구")?.benefitCount, 0);
  assert.equal(byName.get("강남구")?.hasGuide, true);
});

test("district entries follow the tile grid row by row", async () => {
  const entries = buildDistrictMapEntries({
    districts: SEOUL_DISTRICTS,
    benefits: [],
    foodOverviews: await getFoodDistrictOverviews(),
  });

  assert.deepEqual(
    entries.slice(0, 6).map((entry) => [entry.name, entry.row, entry.col]),
    [
      ["은평구", 1, 1],
      ["종로구", 1, 2],
      ["강북구", 1, 3],
      ["도봉구", 1, 4],
      ["노원구", 1, 5],
      ["강서구", 2, 1],
    ],
  );
  const last = entries.at(-1);
  assert.deepEqual([last?.name, last?.row, last?.col], ["송파구", 5, 5]);
});

test("district entries fail when a district has no food overview", () => {
  assert.throws(() =>
    buildDistrictMapEntries({ districts: SEOUL_DISTRICTS, benefits: [], foodOverviews: [] }),
  );
});

test("event summary counts visible, ongoing and free events per district for the given day", () => {
  const summaries = summarizeEventsByDistrict(
    [
      makeEvent({ id: "ended", startDate: "2026-10-01", endDate: "2026-10-29" }),
      makeEvent({ id: "ongoing-free", startDate: "2026-10-20", endDate: "2026-11-10", isFree: true }),
      makeEvent({ id: "today", startDate: "2026-10-30", endDate: "2026-10-30" }),
      makeEvent({ id: "upcoming-free", startDate: "2026-11-05", endDate: "2026-11-06", isFree: true }),
      makeEvent({ id: "mapo", district: "마포구", startDate: "2026-11-01", endDate: "2026-11-01" }),
    ],
    "2026-10-30",
  );

  assert.deepEqual(
    {
      visibleCount: summaries.get("종로구")?.visibleCount,
      ongoingCount: summaries.get("종로구")?.ongoingCount,
      freeCount: summaries.get("종로구")?.freeCount,
    },
    { visibleCount: 3, ongoingCount: 2, freeCount: 2 },
  );
  assert.equal(summaries.get("마포구")?.visibleCount, 1);
  assert.equal(summaries.get("마포구")?.ongoingCount, 0);
  assert.equal(summaries.get("관악구"), undefined);
});

test("featured events put ongoing events first by nearest end date, then upcoming by start date, at most three", () => {
  const summaries = summarizeEventsByDistrict(
    [
      makeEvent({ id: "upcoming-late", startDate: "2026-11-20", endDate: "2026-11-21" }),
      makeEvent({ id: "upcoming-soon", startDate: "2026-11-01", endDate: "2026-11-01" }),
      makeEvent({ id: "ongoing-recent", startDate: "2026-10-29", endDate: "2026-11-30" }),
      makeEvent({ id: "ongoing-old", startDate: "2026-09-01", endDate: "2026-12-31" }),
    ],
    "2026-10-30",
  );
  const featured = summaries.get("종로구")?.featured ?? [];

  assert.deepEqual(
    featured.map((event) => [event.id, event.isOngoing]),
    [
      ["ongoing-recent", true],
      ["ongoing-old", true],
      ["upcoming-soon", false],
    ],
  );
});

test("metric steps follow the spec ranges", () => {
  const steps = (metric: Parameters<typeof getMetricStep>[0], values: number[]) =>
    values.map((value) => getMetricStep(metric, value));

  assert.deepEqual(steps("benefits", [15, 24, 25, 34, 35, 44, 45, 59, 60, 108]), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(steps("events", [0, 1, 2, 3, 4, 5, 7, 8, 11]), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(steps("free", [0, 1, 2, 3, 4, 5, 6, 9]), [0, 1, 2, 2, 3, 3, 4, 4]);
});

test("guide districts link to their guide and filtered lists", () => {
  const links = getDistrictLinks(makeEntry({ name: "종로구", slug: "jongno", hasGuide: true, benefitCount: 58 }), 11);

  assert.equal(links.page, "/districts/jongno");
  assert.equal(links.events, `/events?district=${encodeURIComponent("종로구")}`);
  assert.equal(links.benefits, `/benefits?district=${encodeURIComponent("종로구")}`);
  assert.deepEqual(links.food, { href: "/districts/jongno/food", isExternal: false });
});

test("districts without a guide also lead with their district page", () => {
  const links = getDistrictLinks(
    makeEntry({ name: "구로구", slug: "guro", food: { href: "https://map.kakao.com/?q=구로구", isExternal: true, placeCount: 12 } }),
    5,
  );

  assert.equal(links.page, "/districts/guro");
  assert.equal(links.events, `/events?district=${encodeURIComponent("구로구")}`);
  assert.equal(links.benefits, `/benefits?district=${encodeURIComponent("구로구")}`);
  assert.deepEqual(links.food, { href: "https://map.kakao.com/?q=구로구", isExternal: true });
});

test("every district on the map links to a district page that the route builds", () => {
  const entries = buildDistrictMapEntries({
    districts: SEOUL_DISTRICTS,
    benefits: [],
    foodOverviews: SEOUL_DISTRICTS.map(({ name }) => ({ name, href: "#", linkType: "map" as const, placeCount: 12 })),
  });
  const pages = new Set(entries.map((entry) => getDistrictLinks(entry, 0).page));

  assert.deepEqual(pages, new Set(SEOUL_DISTRICTS.map((district) => `/districts/${district.slug}`)));
  assert.equal(entries.filter((entry) => entry.hasGuide).length, 10);
});

test("districts without events drop the event list link", () => {
  const links = getDistrictLinks(makeEntry({ name: "관악구", slug: "gwanak" }), 0);

  assert.equal(links.page, "/districts/gwanak");
  assert.equal(links.events, null);
});

test("district content keeps only items whose district is exactly that district", () => {
  const items = [
    { id: "jung", district: "중구" },
    { id: "jungnang", district: "중랑구" },
    { id: "seoul", district: "서울특별시" },
  ];

  assert.deepEqual(filterByDistrict(items, "중구").map((item) => item.id), ["jung"]);
});

test("district pages count benefits and events the same way as the tile map", async () => {
  const benefits = [{ district: "마포구" }, { district: "마포구" }, { district: "서울특별시" }, { district: "강북구" }];
  const entries = buildDistrictMapEntries({
    districts: SEOUL_DISTRICTS,
    benefits,
    foodOverviews: await getFoodDistrictOverviews(),
  });
  const today = "2026-11-02";
  const events = [
    makeEvent({ id: "jung-1", district: "중구", startDate: "2026-11-01", endDate: "2026-11-30", isFree: true }),
    makeEvent({ id: "jung-2", district: "중구", startDate: "2026-11-10", endDate: "2026-11-10" }),
    makeEvent({ id: "jung-ended", district: "중구", startDate: "2026-10-01", endDate: "2026-10-02" }),
    makeEvent({ id: "jungnang", district: "중랑구", startDate: "2026-11-05", endDate: "2026-11-05" }),
  ];
  const jungEvents = filterByDistrict(filterVisibleEvents(events, today), "중구");
  const jungSummary = summarizeEventsByDistrict(events, today).get("중구");

  assert.equal(filterByDistrict(benefits, "마포구").length, 2);
  assert.equal(entries.find((entry) => entry.name === "마포구")?.benefitCount, 2);
  assert.equal(benefits.filter(isSeoulWideBenefit).length, 1);
  assert.deepEqual(jungEvents.map((event) => event.id), ["jung-1", "jung-2"]);
  assert.equal(jungSummary?.visibleCount, jungEvents.length);
  assert.equal(jungSummary?.freeCount, jungEvents.filter((event) => event.isFree).length);
});

test("a plain click on a tile selects the district, while new-tab clicks follow the district page link", () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

  assert.equal(selectsTileInsteadOfNavigating(plain), true);
  assert.equal(selectsTileInsteadOfNavigating({ ...plain, metaKey: true }), false);
  assert.equal(selectsTileInsteadOfNavigating({ ...plain, ctrlKey: true }), false);
  assert.equal(selectsTileInsteadOfNavigating({ ...plain, shiftKey: true }), false);
  assert.equal(selectsTileInsteadOfNavigating({ ...plain, altKey: true }), false);
  assert.equal(selectsTileInsteadOfNavigating({ ...plain, button: 1 }), false);
});

test("romanized district names get soft hyphens at syllable boundaries so narrow map tiles break between syllables", () => {
  const shown = (name: string) => hyphenateRomanizedName(name).replaceAll("\u00AD", "-");
  assert.equal(shown("Yeongdeungpo"), "Yeong-deung-po");
  assert.equal(shown("Dongdaemun"), "Dong-dae-mun");
  assert.equal(shown("Geumcheon"), "Geum-cheon");
  assert.equal(shown("Eunpyeong"), "Eun-pyeong");
  assert.equal(shown("Seocho"), "Seo-cho");
  assert.equal(shown("Jung"), "Jung");
  assert.equal(shown("Jung-gu"), "Jung-gu");
  assert.equal(shown("Jung District"), "Jung District");
  // 한자·가나는 브라우저가 글자 사이에서 줄을 바꾸므로 건드리지 않는다.
  assert.equal(hyphenateRomanizedName("永登浦"), "永登浦");
  assert.equal(hyphenateRomanizedName("ヨンドゥンポ"), "ヨンドゥンポ");
});
