import assert from "node:assert/strict";
import test from "node:test";
import { getDistrictBySlug } from "./districts.ts";
import { fitPageTitle } from "./page-metadata.ts";
import {
  formatHubDate,
  formatHubPeriod,
  getSeasonHubBySlug,
  getSeasonHubNotice,
  getSeasonHubPath,
  getSeasonHubsForDistrict,
  getSeasonHubsForEvent,
  getSeasonHubSitemapPaths,
  getSeasonHubStatus,
  getUnfinishedSeasonHubs,
  SEASON_HUBS,
  type SeasonHub,
} from "./season-hubs.ts";

const lantern = getSeasonHubBySlug("seoul-lantern-festival")!;
const market = getSeasonHubBySlug("gwanghwamun-market")!;

function isOfficialHost(url: string) {
  const { protocol, hostname } = new URL(url);
  return (
    protocol === "https:" &&
    (["www.stolantern.com", "winterfestival.co.kr", "www.winterfestival.co.kr"].includes(hostname) ||
      hostname.endsWith(".go.kr"))
  );
}

const skatingHub: SeasonHub = {
  slug: "seoul-plaza-skating",
  name: "26-27 서울광장 스케이트장",
  title: "서울광장 스케이트장 운영시간·이용료",
  heading: "서울광장 스케이트장 일정과 이용료",
  description: "서울광장 스케이트장 일정과 이용료를 정리했습니다.",
  period: {
    startDate: "2026-12-18",
    endDate: "2027-02-09",
    sources: [{ label: "서울윈터페스티벌 세부 축제", url: "https://winterfestival.co.kr/program-festivals" }],
  },
  checkedAt: "2026-12-05",
  districtSlug: "jung",
  eventId: "seoul-event-159961",
  relatedEventIds: [],
  intro: [],
  facts: [],
  officialLinks: [],
};

test("opens the lantern festival and Gwanghwamun market hubs under /seasons/", () => {
  assert.deepEqual(getSeasonHubSitemapPaths(), ["/seasons/seoul-lantern-festival", "/seasons/gwanghwamun-market"]);
  assert.equal(lantern.eventId, "seoul-event-159958");
  assert.equal(market.eventId, "seoul-event-159960");
  assert.equal(getSeasonHubBySlug("missing"), null);
});

test("a new hub opens from one data entry: route, sitemap, event and district links", () => {
  const hubs = [...SEASON_HUBS, skatingHub];

  assert.equal(getSeasonHubBySlug("seoul-plaza-skating", hubs), skatingHub);
  assert.ok(getSeasonHubSitemapPaths(hubs).includes("/seasons/seoul-plaza-skating"));
  assert.deepEqual(
    getSeasonHubsForEvent("seoul-event-159961", hubs).map((hub) => hub.slug),
    ["gwanghwamun-market", "seoul-lantern-festival", "seoul-plaza-skating"],
  );
  assert.deepEqual(getSeasonHubsForDistrict("jung", hubs), [skatingHub]);
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-20", hubs).map((hub) => hub.slug),
    ["seoul-lantern-festival", "seoul-plaza-skating"],
  );
});

test("status follows the build date in Seoul, including both end days", () => {
  assert.equal(getSeasonHubStatus(lantern, "2026-12-10"), "upcoming");
  assert.equal(getSeasonHubStatus(lantern, "2026-12-11"), "ongoing");
  assert.equal(getSeasonHubStatus(lantern, "2027-01-31"), "ongoing");
  assert.equal(getSeasonHubStatus(lantern, "2027-02-01"), "ended");
  assert.equal(getSeasonHubStatus(market, "2027-01-11"), "ended");
});

test("ended hubs show an end notice and leave the list of current hubs", () => {
  assert.match(getSeasonHubNotice(market, "ended"), /^올해 행사는 2027년 1월 10일\(일\)에 끝났습니다\./);
  assert.match(getSeasonHubNotice(market, "upcoming"), /2026년 12월 11일\(금\)에 시작합니다/);
  assert.match(getSeasonHubNotice(lantern, "ongoing"), /2027년 1월 31일\(일\)까지/);
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-11").map((hub) => hub.slug),
    ["seoul-lantern-festival"],
  );
  assert.deepEqual(getUnfinishedSeasonHubs("2027-02-01"), []);
});

test("formats official periods with Korean weekdays", () => {
  assert.equal(formatHubDate("2026-12-11"), "2026년 12월 11일(금)");
  assert.equal(formatHubPeriod(lantern.period), "2026년 12월 11일(금) ~ 2027년 1월 31일(일), 52일");
});

test("links each hub from its main event, related events and district page", () => {
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-159958"), [lantern]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-160015"), [market, lantern]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-000000"), []);
  assert.deepEqual(getSeasonHubsForDistrict("jongno"), [market, lantern]);
  assert.equal(getSeasonHubPath(market), "/seasons/gwanghwamun-market");
});

test("every hub fact carries an official source and every link points to an official site", () => {
  for (const hub of SEASON_HUBS) {
    const sourced = [hub.period, ...hub.facts, ...hub.intro];
    for (const item of sourced) {
      assert.ok(item.sources.length > 0, `${hub.slug} item has a source`);
    }
    for (const { url } of [...sourced.flatMap((item) => item.sources), ...hub.officialLinks]) {
      assert.ok(isOfficialHost(url), `${hub.slug} ${url} is an official https site`);
    }
    for (const label of ["시간", "장소", "요금"]) {
      assert.ok(hub.facts.some((fact) => fact.label === label), `${hub.slug} has ${label}`);
    }
  }
});

test("hub copy fits the site's title rule and stays unique", () => {
  for (const hub of SEASON_HUBS) {
    assert.equal(fitPageTitle(hub.title), hub.title, `${hub.slug} title is not cut`);
    assert.doesNotMatch(hub.title, /서울시티/, `${hub.slug} title leaves the brand to the template`);
    assert.ok(getDistrictBySlug(hub.districtSlug), `${hub.slug} district exists`);
    assert.match(hub.period.startDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(hub.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(hub.period.startDate <= hub.period.endDate);
  }
  for (const field of ["slug", "title", "heading", "description"] as const) {
    assert.equal(new Set(SEASON_HUBS.map((hub) => hub[field])).size, SEASON_HUBS.length, `${field} is unique`);
  }
});
