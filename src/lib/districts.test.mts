import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  getDistrictByName,
  getDistrictBySlug,
  getDistrictIndexVerdicts,
  getDistrictPageCopy,
  getDistrictSitemapPaths,
  getGuidedDistrictBySlug,
  getGuidedDistricts,
  getNeighborDistricts,
  HUB_INDEX_MIN_BENEFITS,
  isIndexedDistrict,
  SEOUL_DISTRICTS,
} from "./districts.ts";

function benefitsIn(counts: Record<string, number>) {
  return Object.entries(counts).flatMap(([district, count]) => Array.from({ length: count }, () => ({ district })));
}

test("lists all 25 Seoul districts once, one per cell of a 5x5 tile grid", () => {
  const slugs = SEOUL_DISTRICTS.map((district) => district.slug);
  const names = SEOUL_DISTRICTS.map((district) => district.name);
  const cells = SEOUL_DISTRICTS.map((district) => `${district.row}:${district.col}`);

  assert.equal(SEOUL_DISTRICTS.length, 25);
  assert.equal(new Set(slugs).size, 25);
  assert.equal(new Set(names).size, 25);
  assert.equal(new Set(cells).size, 25);
  for (const district of SEOUL_DISTRICTS) {
    assert.match(district.name, /구$/, `${district.slug} name ends with 구`);
    assert.ok(district.row >= 1 && district.row <= 5, `${district.name} row in range`);
    assert.ok(district.col >= 1 && district.col <= 5, `${district.name} col in range`);
  }
});

test("keeps the tile layout for corner and center districts", () => {
  const positionOf = (name: string) => {
    const district = SEOUL_DISTRICTS.find((candidate) => candidate.name === name);
    return district ? [district.row, district.col] : null;
  };

  assert.deepEqual(positionOf("은평구"), [1, 1]);
  assert.deepEqual(positionOf("노원구"), [1, 5]);
  assert.deepEqual(positionOf("금천구"), [5, 1]);
  assert.deepEqual(positionOf("송파구"), [5, 5]);
  assert.deepEqual(positionOf("중구"), [3, 3]);
});

test("uses the planned slugs for districts without a guide", () => {
  const hubs = SEOUL_DISTRICTS.filter((district) => !district.guide);

  assert.deepEqual(new Map(hubs.map((district) => [district.slug, district.name])), new Map([
    ["dongdaemun", "동대문구"],
    ["jungnang", "중랑구"],
    ["seongbuk", "성북구"],
    ["gangbuk", "강북구"],
    ["dobong", "도봉구"],
    ["nowon", "노원구"],
    ["eunpyeong", "은평구"],
    ["yangcheon", "양천구"],
    ["gangseo", "강서구"],
    ["guro", "구로구"],
    ["geumcheon", "금천구"],
    ["dongjak", "동작구"],
    ["gwanak", "관악구"],
    ["seocho", "서초구"],
    ["gangdong", "강동구"],
  ]));
});

test("gives every district an https district office address", () => {
  for (const district of SEOUL_DISTRICTS) {
    const url = new URL(district.officeUrl);
    assert.equal(url.protocol, "https:", `${district.name} office url is https`);
  }
  assert.equal(new Set(SEOUL_DISTRICTS.map((district) => district.officeUrl)).size, 25);
});

test("returns the ten guided districts in their editorial order", () => {
  const guided = getGuidedDistricts();

  assert.deepEqual(guided.map((district) => district.slug), [
    "jongno",
    "jung",
    "mapo",
    "seongdong",
    "yongsan",
    "gangnam",
    "songpa",
    "yeongdeungpo",
    "seodaemun",
    "gwangjin",
  ]);
  for (const district of guided) {
    assert.ok(district.guide.headline.length > 0, `${district.name} has a headline`);
    assert.ok(district.guide.nearbyAreas.length > 0, `${district.name} has nearby areas`);
  }
});

test("finds a guided district by slug and not a district without a guide", () => {
  assert.equal(getGuidedDistrictBySlug("mapo")?.name, "마포구");
  assert.equal(getGuidedDistrictBySlug("gwanak"), null);
  assert.equal(getGuidedDistrictBySlug("unknown"), null);
});

test("finds every district by slug, with or without a guide", () => {
  for (const district of SEOUL_DISTRICTS) {
    assert.equal(getDistrictBySlug(district.slug), district);
  }
  assert.equal(getDistrictBySlug("unknown"), null);
});

test("keeps the Seoul administrative order that the data collection scripts read", () => {
  assert.deepEqual(
    SEOUL_DISTRICTS.map((district) => district.name),
    [
      "종로구", "중구", "용산구", "성동구", "광진구", "동대문구", "중랑구", "성북구", "강북구",
      "도봉구", "노원구", "은평구", "서대문구", "마포구", "양천구", "강서구", "구로구", "금천구",
      "영등포구", "동작구", "관악구", "서초구", "강남구", "송파구", "강동구",
    ],
  );
});

test("finds a district by its exact name and nothing for other region values", () => {
  for (const district of SEOUL_DISTRICTS) {
    assert.equal(getDistrictByName(district.name), district);
  }
  for (const name of ["서울특별시", "", "중", "부산 중구", "수원시 장안구"]) {
    assert.equal(getDistrictByName(name), null, name);
  }
});

test("links each district to the districts next to it on the 5x5 tile grid", () => {
  const neighborNames = (slug: string) =>
    getNeighborDistricts(getDistrictBySlug(slug)!).map((district) => district.name);

  assert.deepEqual(neighborNames("jung"), ["성북구", "마포구", "성동구", "용산구"]);
  assert.deepEqual(neighborNames("eunpyeong"), ["종로구", "강서구"]);
  assert.deepEqual(neighborNames("dobong"), ["강북구", "노원구", "동대문구"]);
  assert.deepEqual(neighborNames("songpa"), ["광진구", "서초구"]);
});

test("spreads neighbor links evenly: every district gets 2 to 4, and links go both ways", () => {
  const inbound = new Map(SEOUL_DISTRICTS.map((district) => [district.slug, 0]));

  for (const district of SEOUL_DISTRICTS) {
    for (const neighbor of getNeighborDistricts(district)) {
      assert.notEqual(neighbor, district);
      assert.ok(getNeighborDistricts(neighbor).includes(district), `${neighbor.name} links back to ${district.name}`);
      inbound.set(neighbor.slug, inbound.get(neighbor.slug)! + 1);
    }
  }

  const counts = [...inbound.values()].sort((a, b) => a - b);
  assert.equal(counts[0], 2);
  assert.equal(counts[12], 3);
  assert.equal(counts[24], 4);
  assert.equal(counts.filter((count) => count === 2).length, 4);
});

test("indexes a district without a guide from 20 benefits, and a guided district at any count", () => {
  const gwanak = getDistrictBySlug("gwanak")!;
  const gangnam = getDistrictBySlug("gangnam")!;

  assert.equal(HUB_INDEX_MIN_BENEFITS, 20);
  assert.equal(isIndexedDistrict(gwanak, 19), false);
  assert.equal(isIndexedDistrict(gwanak, 20), true);
  assert.equal(isIndexedDistrict(gangnam, 18), true);
  assert.equal(isIndexedDistrict(gangnam, 0), true);
});

test("keeps a district without a guide out of the index when it has no intro", () => {
  const gwanak = getDistrictBySlug("gwanak")!;
  assert.ok(!gwanak.guide);

  assert.equal(isIndexedDistrict({ ...gwanak, intro: "" }, 50), false);
  assert.equal(isIndexedDistrict({ ...gwanak, intro: "  " }, 50), false);
});

test("counts each district's own benefits only, not Seoul-wide or other districts", () => {
  const verdicts = getDistrictIndexVerdicts(
    benefitsIn({ 관악구: 20, 강동구: 19, 서울특별시: 300, "부산 중구": 30 }),
  );
  const bySlug = new Map(verdicts.map((verdict) => [verdict.district.slug, verdict]));

  assert.equal(verdicts.length, 25);
  assert.deepEqual(bySlug.get("gwanak"), { district: getDistrictBySlug("gwanak"), benefitCount: 20, indexed: true });
  assert.deepEqual(bySlug.get("gangdong"), { district: getDistrictBySlug("gangdong"), benefitCount: 19, indexed: false });
  assert.equal(bySlug.get("jung")?.benefitCount, 0);
  assert.equal(bySlug.get("jung")?.indexed, true);
});

test("lists exactly the indexed districts in the sitemap, plus the list and guided food pages", () => {
  const verdicts = getDistrictIndexVerdicts(benefitsIn({ 관악구: 25, 서초구: 20, 강동구: 9, 중랑구: 19 }));
  const paths = getDistrictSitemapPaths(verdicts);
  const districtPagePaths = paths.filter((path) => /^\/districts\/[a-z]+$/.test(path));
  const indexedPaths = verdicts.filter(({ indexed }) => indexed).map(({ district }) => `/districts/${district.slug}`);

  assert.deepEqual(new Set(districtPagePaths), new Set(indexedPaths));
  assert.equal(districtPagePaths.length, 12);
  assert.ok(paths.includes("/districts"));
  assert.ok(!paths.includes("/districts/gangdong"));
  assert.ok(!paths.includes("/districts/jungnang"));
  assert.deepEqual(
    paths.filter((path) => path.endsWith("/food")),
    getGuidedDistricts().map((district) => `/districts/${district.slug}/food`),
  );
  assert.equal(new Set(paths).size, paths.length);
});

test("titles a district without a guide by its events and benefits, and keeps guided copy", () => {
  const gwanak = getDistrictPageCopy(getDistrictBySlug("gwanak")!);
  const mapo = getDistrictPageCopy(getDistrictBySlug("mapo")!);

  assert.equal(gwanak.title, "관악구 행사·생활 혜택");
  assert.equal(gwanak.heading, "관악구 행사·생활 혜택");
  assert.equal(mapo.title, "마포구 가이드");
  assert.equal(mapo.heading, getGuidedDistrictBySlug("mapo")?.guide.headline);
  assert.equal(
    mapo.description,
    `마포구의 주요 권역, 상황별 코스, 서울 행사와 공공 혜택을 한 페이지에서 확인하세요. ${getGuidedDistrictBySlug("mapo")?.guide.summary}`,
  );
});

test("heads the events of every district as events held in that district", () => {
  for (const district of SEOUL_DISTRICTS) {
    assert.equal(getDistrictPageCopy(district).eventsHeading, `${district.name}에서 열리는 행사`);
  }
  assert.equal(getDistrictPageCopy(getDistrictBySlug("jung")!).eventsHeading, "중구에서 열리는 행사");
});

test("describes each district without a guide by its own intro", () => {
  const hubs = SEOUL_DISTRICTS.filter((district) => !district.guide);
  const descriptions = hubs.map((district) => getDistrictPageCopy(district).description);

  for (const district of hubs) {
    assert.equal(getDistrictPageCopy(district).description, district.intro);
  }
  assert.equal(new Set(descriptions).size, 15);
});

test("gives every district without a guide a one- or two-sentence intro that names the district", () => {
  const hubs = SEOUL_DISTRICTS.filter((district) => !district.guide);

  assert.equal(hubs.length, 15);
  for (const district of hubs) {
    const intro = district.intro ?? "";
    const sentences = intro.split(/(?<=다\.)\s*/).filter(Boolean);

    assert.ok(intro.length >= 100 && intro.length <= 150, `${district.name} intro is 100-150 chars (${intro.length})`);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, `${district.name} intro has 1-2 sentences`);
    for (const sentence of sentences) {
      assert.ok(sentence.includes(district.name), `${district.name} named in "${sentence}"`);
    }
  }
  assert.equal(new Set(hubs.map((district) => district.intro)).size, 15);
});

test("keeps each intro identical to the approved sentence in the sources document", () => {
  const doc = readFileSync(new URL("../../docs/works/district_hubs/intros.md", import.meta.url), "utf8");
  const approved = new Map(
    [...doc.matchAll(/^\| \S+ \| `([a-z]+)` \| ([^|]+) \| \d+ \|/gm)].map(([, slug, intro]) => [slug, intro]),
  );
  const hubs = SEOUL_DISTRICTS.filter((district) => !district.guide);

  assert.equal(approved.size, 15);
  assert.deepEqual(new Map(hubs.map((district) => [district.slug, district.intro])), approved);
});
