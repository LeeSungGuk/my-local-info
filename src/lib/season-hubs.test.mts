import assert from "node:assert/strict";
import test from "node:test";
import { getDistrictBySlug } from "./districts.ts";
import { getTodayInSeoul } from "./event-visibility.ts";
import { fitPageTitle } from "./page-metadata.ts";
import {
  formatHubDate,
  formatHubPeriod,
  getSeasonHubBySlug,
  getSeasonHubCopy,
  getSeasonHubEndedSentence,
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
const skating = getSeasonHubBySlug("seoul-plaza-skating-rink")!;

function isOfficialHost(url: string) {
  const { protocol, hostname } = new URL(url);
  return (
    protocol === "https:" &&
    (["www.stolantern.com", "winterfestival.co.kr", "www.winterfestival.co.kr"].includes(hostname) ||
      hostname.endsWith(".go.kr"))
  );
}

const newHub: SeasonHub = {
  slug: "test-new-hub",
  name: "시험용 새 허브",
  title: "시험용 새 허브 일정",
  heading: "시험용 새 허브 일정",
  description: "시험용 새 허브 일정을 정리했습니다.",
  period: {
    startDate: "2026-12-18",
    endDate: "2027-02-09",
    sources: [{ label: "서울윈터페스티벌 세부 축제", url: "https://winterfestival.co.kr/program-festivals" }],
  },
  place: "서울광장",
  checkedAt: "2026-12-05",
  districtSlug: "yongsan",
  eventId: "seoul-event-000001",
  relatedEventIds: ["seoul-event-159961"],
  intro: [],
  facts: [],
  officialLinks: [],
};

const cherryHub: SeasonHub = {
  ...newHub,
  slug: "seoul-cherry-blossom",
  name: "2027 서울 벚꽃 명소",
  title: "서울 벚꽃 명소",
  heading: "서울 벚꽃 명소",
  description: "서울 벚꽃 명소를 정리했습니다.",
  period: { startDate: "2027-03-28", endDate: "2027-04-12", sources: newHub.period.sources },
  place: "서울 곳곳",
  districtSlug: "yeongdeungpo",
  spots: {
    heading: "서울 벚꽃 명소",
    items: [
      {
        name: "석촌호수",
        districtSlug: "songpa",
        text: "석촌호수 둘레길에서 벚꽃 축제가 열립니다.",
        endedText: "석촌호수 둘레길에서 벚꽃 축제가 열렸습니다.",
        sources: [{ label: "송파구", url: "https://www.songpa.go.kr" }],
      },
    ],
  },
};

test("opens the lantern festival, Gwanghwamun market and Seoul Plaza skating rink hubs under /seasons/", () => {
  assert.deepEqual(getSeasonHubSitemapPaths(), [
    "/seasons/seoul-lantern-festival",
    "/seasons/gwanghwamun-market",
    "/seasons/seoul-plaza-skating-rink",
  ]);
  assert.equal(lantern.eventId, "seoul-event-159958");
  assert.equal(market.eventId, "seoul-event-159960");
  assert.equal(skating.eventId, "seoul-event-159961");
  assert.equal(getSeasonHubBySlug("missing"), null);
});

test("a new hub opens from one data entry: route, sitemap, event and district links", () => {
  const hubs = [...SEASON_HUBS, newHub];

  assert.equal(getSeasonHubBySlug("test-new-hub", hubs), newHub);
  assert.ok(getSeasonHubSitemapPaths(hubs).includes("/seasons/test-new-hub"));
  assert.deepEqual(
    getSeasonHubsForEvent("seoul-event-159961", hubs).map((hub) => hub.slug),
    ["gwanghwamun-market", "seoul-lantern-festival", "seoul-plaza-skating-rink", "test-new-hub"],
  );
  assert.deepEqual(getSeasonHubsForDistrict("yongsan", hubs), [newHub]);
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-20", hubs).map((hub) => hub.slug),
    ["seoul-lantern-festival", "seoul-plaza-skating-rink", "test-new-hub"],
  );
});

test("a hub with a spot list opens it from data: heading, spot district links and ended text", () => {
  const hubs = [...SEASON_HUBS, cherryHub];

  assert.equal(cherryHub.spots?.heading, "서울 벚꽃 명소");
  assert.deepEqual(getSeasonHubsForDistrict("songpa", hubs), [cherryHub]);
  assert.deepEqual(getSeasonHubsForDistrict("yeongdeungpo", hubs), [cherryHub]);
  assert.deepEqual(getSeasonHubsForDistrict("seocho", hubs), []);
  assert.deepEqual(
    getSeasonHubCopy(cherryHub, "ongoing").spots.map(({ name, districtSlug, text }) => ({ name, districtSlug, text })),
    [{ name: "석촌호수", districtSlug: "songpa", text: "석촌호수 둘레길에서 벚꽃 축제가 열립니다." }],
  );
  assert.deepEqual(getSeasonHubCopy(cherryHub, "ended").spots, [
    {
      name: "석촌호수",
      districtSlug: "songpa",
      text: "석촌호수 둘레길에서 벚꽃 축제가 열렸습니다.",
      sources: cherryHub.spots!.items[0].sources,
    },
  ]);
  assert.deepEqual(getSeasonHubCopy(newHub, "ended").spots, []);
});

test("a hub can replace the ongoing notice, and only the ongoing one", () => {
  const nightHub: SeasonHub = { ...newHub, period: { ...newHub.period, ongoingNotice: "밤 행사입니다." } };

  assert.equal(getSeasonHubCopy(nightHub, "ongoing").notice, "밤 행사입니다.");
  assert.equal(getSeasonHubCopy(nightHub, "upcoming").notice, getSeasonHubCopy(newHub, "upcoming").notice);
  assert.equal(getSeasonHubCopy(nightHub, "ended").notice, getSeasonHubCopy(newHub, "ended").notice);
});

test("status follows the build date in Seoul, including both end days", () => {
  assert.equal(getSeasonHubStatus(lantern, "2026-12-10"), "upcoming");
  assert.equal(getSeasonHubStatus(lantern, "2026-12-11"), "ongoing");
  assert.equal(getSeasonHubStatus(lantern, "2027-01-31"), "ongoing");
  assert.equal(getSeasonHubStatus(lantern, "2027-02-01"), "ended");
  assert.equal(getSeasonHubStatus(market, "2027-01-11"), "ended");
});

test("status changes at midnight in Seoul on the start day and the day after the end", () => {
  const statusAt = (instant: string) => getSeasonHubStatus(lantern, getTodayInSeoul(new Date(instant)));

  assert.equal(statusAt("2026-12-10T14:59:59Z"), "upcoming");
  assert.equal(statusAt("2026-12-10T15:00:00Z"), "ongoing");
  assert.equal(statusAt("2027-01-31T14:59:59Z"), "ongoing");
  assert.equal(statusAt("2027-01-31T15:00:00Z"), "ended");
});

const FUTURE_TENSE = /열립니다|열리고|이어집니다|나옵니다|시작합니다|걸립니다|운영합니다|있습니다|올해|지금/;

test("upcoming copy keeps the written description and says when the hub starts", () => {
  const copy = getSeasonHubCopy(lantern, "upcoming");

  assert.equal(copy.description, lantern.description);
  assert.equal(copy.notice, "2026년 12월 11일(금)에 시작합니다.");
  assert.deepEqual(copy.intro.map((paragraph) => paragraph.text), lantern.intro.map((paragraph) => paragraph.text));
  assert.match(copy.intro[0].text, /2026년에는 12월 11일\(금\)부터 2027년 1월 31일\(일\)까지 52일 동안/);
});

test("ongoing copy says the hub is open until the end day, never that it starts", () => {
  const copy = getSeasonHubCopy(market, "ongoing");

  assert.equal(copy.description, market.description);
  assert.equal(copy.notice, "지금 열리고 있습니다. 2027년 1월 10일(일)까지입니다.");
  assert.doesNotMatch([copy.description, copy.notice, ...copy.intro.map((p) => p.text)].join(" "), /시작합니다/);
});

test("skating copy while open does not announce the first booking day as still to come", () => {
  const text = getSeasonHubCopy(skating, "ongoing").intro.map((paragraph) => paragraph.text).join(" ");

  assert.match(text, /첫 예약 오픈일은 12월 11일\(금\) 오전 10시입니다/);
  assert.doesNotMatch(text, /12월 11일[^.]*열립니다/);
});

test("ended copy switches description, notice and body to past-tense facts", () => {
  const lanternCopy = getSeasonHubCopy(lantern, "ended");
  const marketCopy = getSeasonHubCopy(market, "ended");

  assert.equal(
    getSeasonHubEndedSentence(lantern),
    "2026 서울빛초롱축제는 2026년 12월 11일부터 2027년 1월 31일까지 청계천 일대에서 열렸습니다.",
  );
  assert.equal(
    getSeasonHubEndedSentence(market),
    "2026 광화문 마켓은 2026년 12월 11일부터 2027년 1월 10일까지 광화문광장 남측과 세종로공원 일대에서 열렸습니다.",
  );
  assert.ok(lanternCopy.description.startsWith(getSeasonHubEndedSentence(lantern)));
  assert.equal(
    marketCopy.notice,
    "2026 광화문 마켓은 2027년 1월 10일(일)에 끝났습니다. 아래는 지난 행사 정보입니다. 다음 일정은 공식 누리집에서 확인해 주세요.",
  );
  assert.match(lanternCopy.intro[0].text, /2026년 축제는 12월 11일\(금\)부터 2027년 1월 31일\(일\)까지 52일 동안 매일 18시부터 23시까지 열렸습니다/);
  assert.deepEqual(lanternCopy.intro.map((p) => p.sources), lantern.intro.map((p) => p.sources));
});

test("every hub has ended copy in the past tense with no guess about next year", () => {
  for (const hub of [...SEASON_HUBS, newHub, cherryHub]) {
    const copy = getSeasonHubCopy(hub, "ended");
    assert.match(getSeasonHubEndedSentence(hub), /열렸습니다\.$/, `${hub.slug} ended sentence`);
    assert.ok(hub.place.trim(), `${hub.slug} has a place for the ended sentence`);
    assert.equal(copy.intro.length, hub.intro.length, `${hub.slug} keeps one paragraph per intro paragraph`);
    assert.equal(copy.spots.length, hub.spots?.items.length ?? 0, `${hub.slug} keeps one entry per spot`);
    for (const text of [copy.description, copy.notice, ...copy.intro.map((p) => p.text), ...copy.spots.map((s) => s.text)]) {
      assert.ok(text.trim(), `${hub.slug} ended text is not empty`);
      assert.doesNotMatch(text, FUTURE_TENSE, `${hub.slug} ended text: ${text}`);
      assert.doesNotMatch(text, new RegExp(String(Number(hub.period.endDate.slice(0, 4)) + 1) + "년 \\d+월"), `${hub.slug} names no next-year date`);
    }
  }
  for (const hub of [...SEASON_HUBS, cherryHub]) {
    for (const paragraph of [...hub.intro, ...(hub.spots?.items ?? [])]) {
      assert.notEqual(paragraph.endedText, paragraph.text, `${hub.slug} rewrites each paragraph and spot for the ended state`);
    }
  }
});

test("ended hubs leave the list of current hubs", () => {
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-11").map((hub) => hub.slug),
    ["seoul-lantern-festival", "seoul-plaza-skating-rink"],
  );
  assert.deepEqual(getUnfinishedSeasonHubs("2027-02-01"), [skating]);
  assert.deepEqual(getUnfinishedSeasonHubs("2027-02-10"), []);
});

test("formats official periods with Korean weekdays", () => {
  assert.equal(formatHubDate("2026-12-11"), "2026년 12월 11일(금)");
  assert.equal(formatHubPeriod(lantern.period), "2026년 12월 11일(금) ~ 2027년 1월 31일(일), 52일");
});

test("links each hub from its main event, related events and district page", () => {
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-159958"), [lantern, skating]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-160015"), [market, lantern, skating]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-159961"), [market, lantern, skating]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-000000"), []);
  assert.deepEqual(getSeasonHubsForDistrict("jongno"), [market, lantern]);
  assert.deepEqual(getSeasonHubsForDistrict("jung"), [skating]);
  assert.equal(getSeasonHubPath(market), "/seasons/gwanghwamun-market");
});

test("every hub fact and spot carries an official source and every link points to an official site", () => {
  for (const hub of [...SEASON_HUBS, cherryHub]) {
    const sourced = [hub.period, ...hub.facts, ...hub.intro, ...(hub.spots?.items ?? [])];
    for (const item of sourced) {
      assert.ok(item.sources.length > 0, `${hub.slug} item has a source`);
    }
    for (const { url } of sourced.flatMap((item) => item.sources)) {
      assert.ok(isOfficialHost(url), `${hub.slug} ${url} is an official https site`);
    }
    for (const { url, via } of hub.officialLinks) {
      assert.equal(new URL(url).protocol, "https:", `${hub.slug} ${url} is https`);
      assert.ok(isOfficialHost(url) || (via && isOfficialHost(via.url)), `${hub.slug} ${url} is official or announced by an official page`);
    }
    for (const spot of hub.spots?.items ?? []) {
      assert.ok(spot.name.trim() && spot.text.trim() && spot.endedText.trim(), `${hub.slug} ${spot.name} has text and ended text`);
      assert.ok(getDistrictBySlug(spot.districtSlug), `${hub.slug} ${spot.name} district exists`);
    }
    assert.ok(!hub.spots || (hub.spots.heading.trim() && hub.spots.items.length > 0), `${hub.slug} spot list has a heading and spots`);
  }
  for (const hub of SEASON_HUBS) {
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
