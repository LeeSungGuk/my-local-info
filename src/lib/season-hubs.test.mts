import assert from "node:assert/strict";
import test from "node:test";
import { getDistrictBySlug } from "./districts.ts";
import { getTodayInSeoul } from "./event-visibility.ts";
import { fitPageTitle } from "./page-metadata.ts";
import { getSeasonHubStructuredData } from "./season-hub-structured-data.ts";
import {
  findSeasonHubEventCandidates,
  findSeasonHubsToRevisit,
  formatHubDate,
  formatHubPeriod,
  formatSeasonHubEventCandidate,
  formatSeasonHubRevisit,
  getSeasonHubBySlug,
  getSeasonHubCopy,
  getSeasonHubEndedSentence,
  getSeasonHubPath,
  getSeasonHubPeriodText,
  getSeasonHubsForDistrict,
  getSeasonHubsForEvent,
  getSeasonHubSitemapPaths,
  getSeasonHubStatus,
  getSeasonHubStatuses,
  hasHubDates,
  getUnfinishedSeasonHubs,
  SEASON_HUBS,
  type HubDatedPeriod,
  type HubUnannouncedPeriod,
  type SeasonHub,
} from "./season-hubs.ts";

// 날짜가 있는 허브로 좁힌다(같은 객체). 종료 문장은 날짜가 있어야 만든다.
function isDated<T extends Pick<SeasonHub, "period">>(hub: T): hub is T & { period: HubDatedPeriod } {
  return hasHubDates(hub.period);
}

function withDates<T extends Pick<SeasonHub, "slug" | "period">>(hub: T): T & { period: HubDatedPeriod } {
  assert.ok(isDated(hub), `${hub.slug} has dates`);
  return hub;
}

const lantern = withDates(getSeasonHubBySlug("seoul-lantern-festival")!);
const market = withDates(getSeasonHubBySlug("gwanghwamun-market")!);
const skating = withDates(getSeasonHubBySlug("seoul-plaza-skating-rink")!);
const newYear = withDates(getSeasonHubBySlug("seoul-new-year")!);
const yeouido = withDates(getSeasonHubBySlug("yeouido-spring-flower-festival")!);
const seokchon = getSeasonHubBySlug("seokchon-cherry-blossom-festival")!;
const cherry = getSeasonHubBySlug("seoul-cherry-blossom")!;

function isOfficialHost(url: string) {
  const { protocol, hostname } = new URL(url);
  return (
    protocol === "https:" &&
    (["www.stolantern.com", "winterfestival.co.kr", "www.winterfestival.co.kr", "astro.kasi.re.kr", "www.ydpcf.or.kr"].includes(hostname) ||
      hostname.endsWith(".go.kr"))
  );
}

const newHub: SeasonHub & { period: HubDatedPeriod } = {
  slug: "test-new-hub",
  name: "시험용 새 허브",
  title: "시험용 새 허브 일정",
  heading: "시험용 새 허브 일정",
  description: "시험용 새 허브 일정을 정리했습니다.",
  period: {
    confirmed: true,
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

// 시험용 벚꽃 허브. 운영 허브(/seasons/seoul-cherry-blossom/)와 주소·이름이 겹치지 않게 시험용 이름을 쓴다.
const cherryHub: SeasonHub & { period: HubDatedPeriod } = {
  ...newHub,
  slug: "test-cherry-blossom",
  name: "시험용 벚꽃 명소",
  title: "시험용 벚꽃 명소",
  heading: "시험용 벚꽃 명소",
  description: "시험용 벚꽃 명소를 정리했습니다.",
  period: { confirmed: true, startDate: "2027-03-28", endDate: "2027-04-12", sources: newHub.period.sources },
  place: "서울 곳곳",
  districtSlug: "yeongdeungpo",
  spots: {
    heading: "시험용 벚꽃 명소",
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

// 장소 목록 허브: 대표 행사가 없어 eventId도 찾을 말도 두지 않는다. 요금 행이 없어 사실 표 제목을 따로 둔다.
const spotListHub: SeasonHub = {
  ...cherryHub,
  slug: "test-spot-list-hub",
  eventId: undefined,
  factsHeading: "개화 시기·장소",
  facts: [{ label: "장소", text: "서울 곳곳의 시험용 벚꽃길", sources: newHub.period.sources }],
  spots: {
    ...cherryHub.spots!,
    footnote: { text: "꽃이 피는 날은 해마다 다릅니다.", sources: newHub.period.sources },
  },
};

test("opens the lantern festival, Gwanghwamun market, Seoul Plaza skating rink, New Year, Yeouido, Seokchon and cherry blossom spot hubs under /seasons/", () => {
  assert.deepEqual(getSeasonHubSitemapPaths(), [
    "/seasons/seoul-lantern-festival",
    "/seasons/gwanghwamun-market",
    "/seasons/seoul-plaza-skating-rink",
    "/seasons/seoul-new-year",
    "/seasons/yeouido-spring-flower-festival",
    "/seasons/seokchon-cherry-blossom-festival",
    "/seasons/seoul-cherry-blossom",
  ]);
  assert.equal(newYear.eventId, "seoul-event-160382");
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
    ["gwanghwamun-market", "seoul-lantern-festival", "seoul-plaza-skating-rink", "test-new-hub", "seoul-new-year"],
  );
  assert.deepEqual(getSeasonHubsForDistrict("yongsan", hubs), [newHub]);
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-20", hubs).map((hub) => hub.slug),
    [
      "seoul-lantern-festival",
      "seoul-plaza-skating-rink",
      "test-new-hub",
      "yeouido-spring-flower-festival",
      "seokchon-cherry-blossom-festival",
      "seoul-cherry-blossom",
    ],
  );
});

test("a hub with a spot list opens it from data: heading, spot district links and ended text", () => {
  const hubs = [...SEASON_HUBS, cherryHub];

  assert.equal(cherryHub.spots?.heading, "시험용 벚꽃 명소");
  assert.deepEqual(getSeasonHubsForDistrict("songpa", hubs), [newYear, cherryHub, seokchon, cherry]);
  assert.deepEqual(getSeasonHubsForDistrict("yeongdeungpo", hubs), [cherryHub, yeouido, cherry]);
  assert.deepEqual(getSeasonHubsForDistrict("gwanak", hubs), []);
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

test("a spot list hub has no main event: no event link, no search words, never reported against event data", () => {
  const hubs = [...SEASON_HUBS, spotListHub];

  assert.equal(spotListHub.eventId, undefined);
  assert.equal(spotListHub.eventSearchTerms, undefined);
  assert.ok(getSeasonHubsForDistrict("songpa", hubs).includes(spotListHub), "a spot's district links the hub");
  assert.deepEqual(
    findSeasonHubEventCandidates([{ id: "seoul-event-900004", title: "시험용 벚꽃 명소 축제" }], [spotListHub]),
    [],
  );
  assert.equal(spotListHub.spots?.footnote?.text, "꽃이 피는 날은 해마다 다릅니다.");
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
  // 일정 발표 전 허브는 끝날 수 없다(늘 진행 전). 날짜가 생기면 이 검사를 받는다.
  for (const hub of [...SEASON_HUBS.filter(isDated), newHub, cherryHub]) {
    const copy = getSeasonHubCopy(hub, "ended");
    // 해마다 같은 사실이라 끝난 뒤에도 그대로 두는 문단(endedText === text)은 시제를 보지 않는다.
    const kept = new Set(hub.intro.filter((p) => p.endedText === p.text).map((p) => p.text));
    const shown = (items: { endedText: string | null }[]) => items.filter((item) => item.endedText !== null).length;
    assert.match(
      getSeasonHubEndedSentence(hub),
      hub.period.confirmed ? /열렸습니다\.$/ : /열릴 예정이었습니다\.$/,
      `${hub.slug} ended sentence`,
    );
    assert.ok(hub.place.trim(), `${hub.slug} has a place for the ended sentence`);
    assert.equal(copy.intro.length, shown(hub.intro), `${hub.slug} keeps one paragraph per intro paragraph with ended text`);
    assert.equal(copy.spots.length, shown(hub.spots?.items ?? []), `${hub.slug} keeps one entry per spot with ended text`);
    for (const text of [copy.description, copy.notice, ...copy.intro.map((p) => p.text), ...copy.spots.map((s) => s.text)]) {
      assert.ok(text.trim(), `${hub.slug} ended text is not empty`);
      if (!kept.has(text)) {
        assert.doesNotMatch(text, FUTURE_TENSE, `${hub.slug} ended text: ${text}`);
      }
      assert.doesNotMatch(text, new RegExp(String(Number(hub.period.endDate.slice(0, 4)) + 1) + "년 \\d+월"), `${hub.slug} names no next-year date`);
    }
  }
  for (const hub of [...SEASON_HUBS.filter((item) => item.eventId !== undefined), cherryHub]) {
    for (const paragraph of [...hub.intro, ...(hub.spots?.items ?? [])]) {
      assert.notEqual(paragraph.endedText, paragraph.text, `${hub.slug} rewrites each paragraph and spot for the ended state`);
    }
  }
});

test("the New Year hub is a two-day hub with a night-safe ongoing notice", () => {
  assert.equal(getSeasonHubStatus(newYear, "2026-12-30"), "upcoming");
  assert.equal(getSeasonHubStatus(newYear, "2026-12-31"), "ongoing");
  assert.equal(getSeasonHubStatus(newYear, "2027-01-01"), "ongoing");
  assert.equal(getSeasonHubStatus(newYear, "2027-01-02"), "ended");

  const { notice } = getSeasonHubCopy(newYear, "ongoing");
  assert.equal(
    notice,
    "새해맞이 기간입니다. 제야의 종 타종행사는 12월 31일(목) 23:15부터 2027년 1월 1일(금) 00:25까지, 1월 1일 서울 해 뜨는 시각은 07:47입니다.",
  );
  assert.doesNotMatch(notice, /지금 열리고/);
  assert.equal(
    getSeasonHubEndedSentence(newYear),
    "2026 제야의 종과 새해 해돋이는 2026년 12월 31일부터 2027년 1월 1일까지 보신각 일대와 서울 해맞이 명소에서 열렸습니다.",
  );
});

test("the New Year hub description names traffic control, last trains and buses, the Jonggak skip and the 15 sunrise events", () => {
  for (const status of ["upcoming", "ongoing"] as const) {
    const { description } = getSeasonHubCopy(newYear, status);
    assert.match(description, /교통 통제, 지하철·버스 막차 연장, 종각역 무정차, .*구청 해맞이 15곳/, status);
    assert.ok(description.length <= 140, `${status} description is ${description.length} characters`);
  }
  assert.ok(getSeasonHubCopy(newYear, "ended").description.startsWith(getSeasonHubEndedSentence(newYear)));
});

test("the New Year hub lists the 15 sunrise events of 2027 and links each spot's district page to the hub", () => {
  const { heading, items } = newYear.spots!;
  const districts = items.map((spot) => spot.districtSlug);

  assert.equal(heading, "2027 서울 해맞이 행사 15곳");
  assert.equal(districts.length, 15);
  assert.equal(new Set(districts).size, 15, "one spot per district");
  for (const slug of districts) {
    assert.ok(getSeasonHubsForDistrict(slug).includes(newYear), `${slug} links the New Year hub`);
  }
  for (const slug of ["jung", "dongjak"]) {
    assert.ok(!getSeasonHubsForDistrict(slug).includes(newYear), `${slug} has no 2027 event and does not link the hub`);
  }
  for (const spot of getSeasonHubCopy(newYear, "ongoing").spots) {
    assert.match(spot.text, /2027년 1월 1일\(금\) 구청 행사는 '[^']+'입니다\./, spot.name);
    assert.match(spot.text, /문의는 \S+ 02-\d{3,4}-\d{4}입니다\./, spot.name);
    assert.ok(spot.sources.some(({ url }) => url.startsWith("https://parks.seoul.go.kr/story/news/")), `${spot.name} cites the city's list`);
  }
  for (const spot of getSeasonHubCopy(newYear, "ended").spots) {
    assert.match(spot.text, /2027년 1월 1일\(금\) 구청 해맞이 행사 장소였습니다\./, `${spot.name} ended text`);
    assert.doesNotMatch(spot.text, /문의|통제/, `${spot.name} ended text drops the visit notes`);
  }
});

test("sunrise spots that moved in 2027 say so beside the name and keep the 2026 place, before and after the day", () => {
  const moved = { "용마산(5보루)": "봉화산 정상 일대", "북한산(도선사)": "북서울꿈의숲 청운답원" };
  for (const status of ["upcoming", "ended"] as const) {
    const withMemo = getSeasonHubCopy(newYear, status).spots.filter((spot) => spot.memo !== undefined);
    assert.deepEqual(withMemo.map(({ name, memo }) => [name, memo]), Object.keys(moved).map((name) => [name, "장소 바뀜"]), status);
    for (const spot of withMemo) {
      assert.ok(spot.text.includes(`2026년 행사는 ${moved[spot.name as keyof typeof moved]}에서 열렸습니다.`), `${status} ${spot.name}`);
    }
  }
});

test("sunrise times and controls appear only for the three districts that announced them", () => {
  const timed = newYear.spots!.items.filter((spot) => /\d{2}:\d{2}/.test(spot.text));
  assert.deepEqual(
    timed.map((spot) => [spot.districtSlug, spot.sources.some(({ url }) => !url.includes("seoul.go.kr") && url.includes(".go.kr"))]),
    [["seongdong", true], ["gwangjin", true], ["songpa", true]],
  );
});

test("the New Year hub has no 발표 전 left", () => {
  for (const status of ["upcoming", "ongoing", "ended"] as const) {
    const { description, notice, intro, spots } = getSeasonHubCopy(newYear, status);
    for (const text of [description, notice, ...intro.map((item) => item.text), ...spots.map((spot) => spot.text)]) {
      assert.doesNotMatch(text, /발표 전/, status);
    }
  }
  for (const { label, text } of newYear.facts) {
    assert.doesNotMatch(text, /발표 전|12월 5일/, label);
  }
});

test("the New Year hub shows Seoul's announced traffic and safety values with the city's page as the source", () => {
  const announced: [label: string, values: string[]][] = [
    ["가까운 역", ["종각역", "안국역", "종로3가역", "을지로입구역", "광화문역"]],
    ["종각역 무정차", ["12월 31일(목) 23:00", "무정차 통과"]],
    ["교통 통제", ["12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 07:00", "종로(", "청계천로(", "우정국로("]],
    ["지하철 연장", ["다음 날 02:00", "99회"]],
    ["버스 연장", ["44개 노선", "다음 날 02:00"]],
    ["버스 우회", ["시내버스 56개", "마을버스 2개", "공항·투어버스 4개", "경기버스 36개", "12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 07:00", "남대문로("]],
    ["폐쇄 정류소", ["25곳", "7곳"]],
    ["따릉이", ["15곳", "12월 31일(목) 09:00 ~ 2027년 1월 1일(금) 09:00"]],
    ["공유 PM·전기자전거", ["12월 31일(목) 18:00 ~ 2027년 1월 1일(금) 09:00"]],
    ["타종 인사", ["시민대표 12명"]],
  ];
  for (const [label, values] of announced) {
    const fact = newYear.facts.find((item) => item.label === label);
    assert.ok(fact, `${label} row exists`);
    for (const value of values) {
      assert.ok(fact.text.includes(value), `${label} says ${value}`);
    }
    assert.ok(
      fact.sources.some(({ url }) => url === "https://www.seoul.go.kr/story/bell/pc.html"),
      `${label} cites the city's page`,
    );
  }
});

test("the bell ringer row lists all 12 people under its sentence", () => {
  const { details = [] } = newYear.facts.find((fact) => fact.label === "타종 인사")!;
  assert.equal(details.flatMap(({ label }) => label.split("·")).length, 12);
  for (const { label, text } of details) {
    assert.ok(text.trim(), `${label} has an introduction`);
  }
});

test("ended hubs leave the list of current hubs", () => {
  assert.deepEqual(
    getUnfinishedSeasonHubs("2027-01-11").map((hub) => hub.slug),
    [
      "seoul-lantern-festival",
      "seoul-plaza-skating-rink",
      "yeouido-spring-flower-festival",
      "seokchon-cherry-blossom-festival",
      "seoul-cherry-blossom",
    ],
  );
  assert.deepEqual(getUnfinishedSeasonHubs("2027-02-01"), [skating, yeouido, seokchon, cherry]);
  assert.deepEqual(getUnfinishedSeasonHubs("2027-02-10"), [yeouido, seokchon, cherry]);
  // 일정 발표 전 허브는 끝나지 않는다. 다시 볼 날짜부터 빌드 로그가 기간을 넣으라고 알린다.
  assert.deepEqual(getUnfinishedSeasonHubs("2027-04-06"), [seokchon, cherry]);
});

test("formats official periods with Korean weekdays", () => {
  assert.equal(formatHubDate("2026-12-11"), "2026년 12월 11일(금)");
  assert.equal(formatHubPeriod(lantern.period), "2026년 12월 11일(금) ~ 2027년 1월 31일(일), 52일");
});

test("links each hub from its main event, related events and district page", () => {
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-159958"), [lantern, skating, newYear]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-160015"), [market, lantern, skating, newYear]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-159961"), [market, lantern, skating, newYear]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-160382"), [market, newYear]);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-000000"), []);
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-149167"), [yeouido]);
  assert.deepEqual(getSeasonHubsForDistrict("jongno"), [market, lantern, newYear, cherry]);
  assert.deepEqual(getSeasonHubsForDistrict("jung"), [skating, cherry]);
  assert.equal(getSeasonHubPath(market), "/seasons/gwanghwamun-market");
});

// 두 칸 모두 사실이 없는 표의 행만 출처 없이 둘 수 있다(초안의 "점등 시간: 발표 전 / 공식 안내에서 찾지 못함").
const NO_FACT_VALUES = new Set(["발표 전", "공식 안내에서 찾지 못함", "-"]);

function tableRows(hub: Pick<SeasonHub, "comparison">) {
  return (hub.comparison?.tables ?? []).flatMap((table) =>
    table.kind === "compare"
      ? table.rows.map((row) => ({ label: row.label, values: [row.current, row.previous], sources: row.sources }))
      : table.rows.map((row) => ({ label: row.label, values: [row.text], sources: row.sources })),
  );
}

test("every hub fact and spot carries an official source and every link points to an official site", () => {
  for (const hub of [...SEASON_HUBS, cherryHub, spotListHub]) {
    const { period } = hub;
    const rows = tableRows(hub);
    const sourced = [
      period,
      ...(hasHubDates(period) && !period.confirmed && period.remark ? [period.remark] : []),
      ...(hub.previousPeriod ? [hub.previousPeriod] : []),
      ...hub.facts,
      ...hub.intro,
      ...(hub.spots?.items ?? []),
      ...rows.filter((row) => !row.values.every((value) => NO_FACT_VALUES.has(value))),
      ...(hub.comparison?.tables.flatMap((table) => (table.footnote ? [table.footnote] : [])) ?? []),
      ...(hub.spots?.footnote ? [hub.spots.footnote] : []),
    ];
    for (const item of sourced) {
      assert.ok(item.sources.length > 0, `${hub.slug} item has a source`);
    }
    for (const { url } of [...sourced, ...rows].flatMap((item) => item.sources)) {
      assert.ok(isOfficialHost(url), `${hub.slug} ${url} is an official https site`);
    }
    for (const { url, via } of hub.officialLinks) {
      assert.equal(new URL(url).protocol, "https:", `${hub.slug} ${url} is https`);
      assert.ok(isOfficialHost(url) || (via && isOfficialHost(via.url)), `${hub.slug} ${url} is official or announced by an official page`);
    }
    for (const spot of hub.spots?.items ?? []) {
      assert.ok(spot.name.trim() && spot.text.trim() && spot.endedText?.trim(), `${hub.slug} ${spot.name} has text and ended text`);
      assert.ok(getDistrictBySlug(spot.districtSlug), `${hub.slug} ${spot.name} district exists`);
    }
    assert.ok(!hub.spots || (hub.spots.heading.trim() && hub.spots.items.length > 0), `${hub.slug} spot list has a heading and spots`);
  }
  // 비교 표가 있는 허브는 시간·장소·요금을 표의 줄("프로그램 운영시간")로 보인다.
  // 장소 목록 허브(spots가 있고 eventId가 없는 허브)는 행사 하나의 시간·요금이 없어 장소만 본다.
  // 요금 행이 없으므로 사실 표 제목도 요금을 말하지 않는다(기본 제목은 "일정·장소·요금").
  for (const hub of [...SEASON_HUBS, spotListHub]) {
    const labels = tableRows(hub).map((row) => row.label);
    const spotList = hub.spots !== undefined && hub.eventId === undefined;
    for (const label of spotList ? ["장소"] : ["시간", "장소", "요금"]) {
      assert.ok(
        hub.facts.some((fact) => fact.label === label) || labels.some((rowLabel) => rowLabel.includes(label)),
        `${hub.slug} has ${label}`,
      );
    }
    if (spotList) {
      assert.ok(hub.factsHeading?.trim(), `${hub.slug} names its facts table`);
      assert.doesNotMatch(hub.factsHeading ?? "", /요금/, `${hub.slug} facts heading does not promise a fee`);
    }
  }
});

test("hub copy fits the site's title rule and stays unique", () => {
  for (const hub of SEASON_HUBS) {
    assert.equal(fitPageTitle(hub.title), hub.title, `${hub.slug} title is not cut`);
    assert.doesNotMatch(hub.title, /서울시티/, `${hub.slug} title leaves the brand to the template`);
    assert.ok(getDistrictBySlug(hub.districtSlug), `${hub.slug} district exists`);
    assert.match(hub.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    const { period } = hub;
    if (hasHubDates(period)) {
      assert.match(period.startDate, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(period.startDate <= period.endDate);
    } else {
      assert.match(period.revisitOn, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(period.text.trim(), `${hub.slug} shows a notice in place of the dates`);
    }
  }
  for (const field of ["slug", "title", "heading", "description"] as const) {
    assert.equal(new Set(SEASON_HUBS.map((hub) => hub[field])).size, SEASON_HUBS.length, `${field} is unique`);
  }
});

test("the Yeouido hub opens without event data and leads with the searched name", () => {
  assert.equal(getSeasonHubPath(yeouido), "/seasons/yeouido-spring-flower-festival");
  assert.equal(yeouido.eventId, undefined);
  assert.deepEqual(yeouido.eventSearchTerms, ["여의도 봄꽃축제", "여의도 벚꽃축제"]);
  assert.ok(yeouido.title.startsWith("여의도 벚꽃축제"));
  assert.ok(yeouido.heading.startsWith("여의도 벚꽃축제"));
  assert.match(yeouido.description, /여의도 봄꽃축제/);
  assert.deepEqual(getSeasonHubsForDistrict("yeongdeungpo"), [yeouido, cherry]);
});

test("a planned period is upcoming before, ongoing during, and ended after its dates in Seoul", () => {
  assert.equal(getSeasonHubStatus(yeouido, "2026-12-18"), "upcoming");
  assert.equal(getSeasonHubStatus(yeouido, "2027-01-30"), "upcoming");
  assert.equal(getSeasonHubStatus(yeouido, "2027-03-31"), "upcoming");
  assert.equal(getSeasonHubStatus(yeouido, "2027-04-01"), "ongoing");
  assert.equal(getSeasonHubStatus(yeouido, "2027-04-05"), "ongoing");
  assert.equal(getSeasonHubStatus(yeouido, "2027-04-06"), "ended");
  assert.equal(getSeasonHubStatus(yeouido, getTodayInSeoul(new Date("2027-03-31T14:59:59Z"))), "upcoming");
  assert.equal(getSeasonHubStatus(yeouido, getTodayInSeoul(new Date("2027-03-31T15:00:00Z"))), "ongoing");
  // 지난해 기간(2026-04-03~04-07)은 상태에 쓰지 않는다.
  assert.equal(getSeasonHubStatus(yeouido, "2026-04-05"), "upcoming");
});

test("the Yeouido period is the organizer's plan, marked beside the dates, with last year shown apart", () => {
  const { period, previousPeriod } = yeouido;
  assert.equal(period.confirmed, false);
  assert.equal(formatHubPeriod(period), "2027년 4월 1일(목) ~ 2027년 4월 5일(월)");
  assert.ok(!period.confirmed && period.memo === "예정, 개화 시기에 따라 바뀔 수 있음");
  assert.ok(
    !period.confirmed &&
      period.remark?.text === "2025년에는 주최 측 예정 기간(4월 2일~6일)과 실제 축제 기간(4월 8일~12일)이 달랐습니다.",
  );
  assert.equal(previousPeriod?.label, "지난해");
  assert.equal(formatHubPeriod(previousPeriod!), "2026년 4월 3일(금) ~ 2026년 4월 7일(화), 5일");
});

test("planned-period copy never states the planned dates as fact", () => {
  const upcoming = getSeasonHubCopy(yeouido, "upcoming");
  assert.equal(upcoming.description, yeouido.description);
  assert.equal(upcoming.notice, "2027년 4월 1일(목)에 시작할 예정입니다. 확정 일정은 발표 전입니다.");
  assert.equal(upcoming.intro.length, 4);

  const ongoing = getSeasonHubCopy(yeouido, "ongoing");
  assert.equal(ongoing.notice, "예정 기간입니다. 방문 전에 공식 누리집에서 실제 일정을 확인해 주세요.");
  assert.doesNotMatch(ongoing.notice, /지금 열리고/);

  const ended = getSeasonHubCopy(yeouido, "ended");
  assert.equal(
    getSeasonHubEndedSentence(yeouido),
    "2027 영등포 여의도 봄꽃축제는 2027년 4월 1일부터 2027년 4월 5일까지 여의서로 벚꽃길과 한강공원 일대에서 열릴 예정이었습니다.",
  );
  assert.ok(ended.description.startsWith(getSeasonHubEndedSentence(yeouido)));
  assert.equal(
    ended.notice,
    "2027 영등포 여의도 봄꽃축제는 2027년 4월 5일(월)까지 열릴 예정이었습니다. 아래는 지난 정보입니다. 실제 일정과 다음 일정은 공식 누리집에서 확인해 주세요.",
  );
  assert.doesNotMatch([ended.description, ended.notice].join(" "), /열렸습니다|끝났습니다|지난 행사/);
  assert.equal(ended.description, `${getSeasonHubEndedSentence(yeouido)} 예정 기간과 공식 누리집 링크를 정리했습니다.`);
  assert.equal(ended.pastEvent, false, "the facts heading does not call a planned festival a past event");
  // "발표 전" 칸이 낡으므로 끝난 뒤에는 비교 표를 보이지 않는다.
  assert.equal(ended.comparison, null);
  assert.equal(upcoming.comparison, yeouido.comparison);
  assert.equal(ongoing.comparison, yeouido.comparison);
  assert.equal(upcoming.pastEvent, false);
  // 발표 전 사실을 담은 2~4문단은 끝난 뒤에 숨기고, 해마다 같은 1문단만 남긴다.
  assert.deepEqual(ended.intro, [{ text: yeouido.intro[0].text, sources: yeouido.intro[0].sources }]);
});

test("a confirmed period keeps the existing notices", () => {
  const confirmed: SeasonHub & { period: HubDatedPeriod } = {
    ...yeouido,
    period: { confirmed: true, startDate: "2027-04-03", endDate: "2027-04-07", sources: yeouido.period.sources },
  };
  assert.equal(getSeasonHubCopy(confirmed, "upcoming").notice, "2027년 4월 3일(토)에 시작합니다.");
  assert.equal(getSeasonHubCopy(confirmed, "ongoing").notice, "지금 열리고 있습니다. 2027년 4월 7일(수)까지입니다.");
  assert.match(getSeasonHubEndedSentence(confirmed), /열렸습니다\.$/);
  const ended = getSeasonHubCopy(confirmed, "ended");
  assert.match(ended.description, /지난 행사의 시간·장소·가는 법과 공식 누리집 링크를 정리했습니다\.$/);
  assert.equal(ended.pastEvent, true);
  assert.equal(ended.comparison, confirmed.comparison, "confirmed values stay in the tables after the end");
  assert.equal(getSeasonHubCopy(lantern, "ended").pastEvent, true);
});

test("the Yeouido comparison tables keep 2027 and last year in their own columns with a source per row", () => {
  const comparison = yeouido.comparison!;
  assert.equal(comparison.currentLabel, "2027");
  assert.equal(comparison.previousLabel, "지난해(2026)");
  assert.deepEqual(
    comparison.tables.map((table) => [table.heading, table.rows.length]),
    [
      ["일정·장소", 10],
      ["교통 통제·가는 길·주차", 10],
      ["윤중로 벚꽃 개화", 6],
    ],
  );
  for (const table of comparison.tables) {
    assert.equal(table.kind, "compare");
  }
  for (const row of comparison.tables.flatMap((table) => (table.kind === "compare" ? table.rows : []))) {
    assert.ok(row.label.trim() && row.current.trim() && row.previous.trim(), row.label);
    assert.ok(row.sources.length > 0, `${row.label} has a source`);
    assert.doesNotMatch(row.current, /^2026-/, `${row.label} keeps 2026 values out of the 2027 column`);
  }
  assert.equal(
    comparison.tables.at(-1)!.footnote?.text,
    "축제는 벚꽃이 필 것으로 보이는 때에 맞춰 열립니다. 하지만 개화일과 축제 일정이 맞지 않을 수 있습니다. 벚꽃이 피지 않아도 축제는 예정대로 열립니다.",
  );
});

test("an event-data title with a hub's search words, spaces ignored, is reported until the hub gets an eventId", () => {
  const events = [
    { id: "seoul-event-900001", title: "2027 영등포 여의도봄꽃축제" },
    { id: "seoul-event-900002", title: "여의도 벚꽃 축제 사진전" },
    { id: "seoul-event-159958", title: "2026 서울빛초롱축제" },
  ];
  assert.deepEqual(findSeasonHubEventCandidates(events), [
    { slug: "yeouido-spring-flower-festival", eventId: "seoul-event-900001", title: "2027 영등포 여의도봄꽃축제" },
    { slug: "yeouido-spring-flower-festival", eventId: "seoul-event-900002", title: "여의도 벚꽃 축제 사진전" },
  ]);
  assert.deepEqual(findSeasonHubEventCandidates([]), []);

  const linked: SeasonHub = { ...yeouido, eventSearchTerms: undefined, eventId: "seoul-event-900001" };
  assert.deepEqual(findSeasonHubEventCandidates(events, [linked]), [], "a linked hub is not reported");
  assert.deepEqual(getSeasonHubsForEvent("seoul-event-900001", [linked]), [linked]);
  assert.equal(
    formatSeasonHubEventCandidate(findSeasonHubEventCandidates(events)[0]),
    '/seasons/yeouido-spring-flower-festival/ 허브에 eventId가 없는데 행사 데이터에 "2027 영등포 여의도봄꽃축제"(seoul-event-900001)가 있습니다. 같은 행사면 허브에 eventId "seoul-event-900001"를 넣어 행사 상세와 이어 주세요.',
  );
});

// 일정 발표 전 허브: 날짜도 예정 기간도 없다. 기간 자리에 허브 데이터의 안내 문구를 보인다.
const unannouncedHub: SeasonHub & { period: HubUnannouncedPeriod } = {
  ...newHub,
  slug: "test-unannounced-hub",
  name: "시험용 발표 전 허브",
  eventId: undefined,
  eventSearchTerms: ["시험용 발표 전 축제"],
  period: {
    confirmed: false,
    text: "2027 일정 발표 전",
    revisitOn: "2027-03-20",
    sources: newHub.period.sources,
  },
  previousPeriod: { label: "지난해(2026)", startDate: "2026-04-03", endDate: "2026-04-11", sources: newHub.period.sources },
  intro: [{ text: "시험용 문단입니다.", endedText: null, sources: newHub.period.sources }],
  comparison: {
    currentLabel: "2027",
    previousLabel: "지난해(2026)",
    tables: [
      {
        kind: "compare",
        heading: "일정",
        rows: [{ label: "기간", current: "발표 전", previous: "2026-04-03 ~ 04-11", sources: newHub.period.sources }],
      },
      {
        kind: "info",
        heading: "가는 길",
        basisLabel: "연도",
        rows: [{ label: "가까운 역", text: "시험역", basis: "2024년 서울시 자료", sources: newHub.period.sources }],
      },
    ],
  },
};

test("a hub with no announced schedule stays upcoming and shows its data notice in place of the dates", () => {
  // 지난해 기간 안(2026-04-05)이나 올해 벚꽃철(2027-04-05)이어도 날짜가 없으면 진행 전이다. 지난해 날짜를 상태에 쓰지 않는다.
  for (const today of ["2026-12-18", "2026-04-05", "2027-03-20", "2027-04-05", "2030-01-01"]) {
    assert.equal(getSeasonHubStatus(unannouncedHub, today), "upcoming", today);
  }
  assert.deepEqual(getSeasonHubStatuses(unannouncedHub), ["upcoming"]);
  assert.deepEqual(getSeasonHubStatuses(yeouido), ["upcoming", "ongoing", "ended"]);
  assert.equal(hasHubDates(unannouncedHub.period), false);
  assert.equal(getSeasonHubPeriodText(unannouncedHub.period), "2027 일정 발표 전");
  assert.equal(getSeasonHubPeriodText(lantern.period), formatHubPeriod(lantern.period));

  const copy = getSeasonHubCopy(unannouncedHub, "upcoming");
  assert.equal(copy.notice, "2027 일정 발표 전");
  assert.equal(copy.description, unannouncedHub.description);
  assert.deepEqual(copy.intro, unannouncedHub.intro);
  assert.equal(copy.comparison, unannouncedHub.comparison);
  assert.equal(copy.pastEvent, false);
  assert.throws(() => getSeasonHubCopy(unannouncedHub, "ended"), /진행 전만/);
  assert.throws(() => getSeasonHubCopy(unannouncedHub, "ongoing"), /진행 전만/);
});

test("a hub with no announced schedule lists after dated hubs and still links from its district", () => {
  const hubs = [unannouncedHub, yeouido, lantern];
  assert.deepEqual(
    getUnfinishedSeasonHubs("2026-12-18", hubs).map((hub) => hub.slug),
    ["seoul-lantern-festival", "yeouido-spring-flower-festival", "test-unannounced-hub"],
  );
  assert.deepEqual(getUnfinishedSeasonHubs("2027-04-06", hubs), [unannouncedHub], "still unfinished after other hubs end");
  assert.deepEqual(getSeasonHubsForDistrict("yongsan", hubs), [unannouncedHub]);
});

test("the build log names an undated hub from its revisit day (Seoul) until the dates are filled in", () => {
  const hubs = [unannouncedHub, yeouido, lantern];
  assert.deepEqual(findSeasonHubsToRevisit("2027-03-19", hubs), []);
  assert.deepEqual(findSeasonHubsToRevisit(getTodayInSeoul(new Date("2027-03-19T14:59:59Z")), hubs), []);
  const expected = [{ slug: "test-unannounced-hub", text: "2027 일정 발표 전", revisitOn: "2027-03-20" }];
  assert.deepEqual(findSeasonHubsToRevisit(getTodayInSeoul(new Date("2027-03-19T15:00:00Z")), hubs), expected);
  assert.deepEqual(findSeasonHubsToRevisit("2027-04-20", hubs), expected);
  assert.equal(
    formatSeasonHubRevisit(expected[0]),
    '/seasons/test-unannounced-hub/ 허브의 다시 볼 날짜(2027-03-20)가 됐는데 기간이 아직 비어 있습니다("2027 일정 발표 전"). 공식 일정을 확인해 기간을 넣거나 다시 볼 날짜를 고쳐 주세요.',
  );
  // 기간을 넣으면 알림이 멎는다.
  const filled: SeasonHub = { ...unannouncedHub, period: { ...newHub.period, startDate: "2027-04-02", endDate: "2027-04-10" } };
  assert.deepEqual(findSeasonHubsToRevisit("2027-04-20", [filled]), []);
});

const KOREAN_VIEW = {
  href: (path: string) => path,
  ts: (text: string) => text,
  t: (key: string) => key,
  isKorean: true,
  langTag: "ko",
};

test("hub JSON-LD is a web page and breadcrumbs only, with no Event, before or after a schedule is announced", () => {
  for (const hub of [unannouncedHub, yeouido, lantern]) {
    const data = getSeasonHubStructuredData(KOREAN_VIEW, hub, hub.description);
    assert.deepEqual(
      data["@graph"].map((node) => node["@type"]),
      ["WebPage", "BreadcrumbList"],
      hub.slug,
    );
    assert.doesNotMatch(JSON.stringify(data), /"Event"|startDate|endDate/, `${hub.slug} has no Event`);
  }
});

test("the Seokchon hub keeps \"석촌호수 벚꽃\" in its title and opens before the 2027 schedule is announced", () => {
  // "석촌호수 벚꽃"은 축제 이름보다 검색이 많다(숏티 초안).
  assert.match(seokchon.title, /석촌호수 벚꽃/);
  assert.equal(seokchon.title, "2027 석촌호수 벚꽃축제 일정·개화 시기·가는 법");
  assert.equal(seokchon.heading, "2027 석촌호수 벚꽃축제: 일정은 발표 전, 지난해 일정과 가는 길");
  assert.equal(getSeasonHubPath(seokchon), "/seasons/seokchon-cherry-blossom-festival");
  assert.equal(seokchon.eventId, undefined);
  assert.deepEqual(seokchon.eventSearchTerms, ["호수벚꽃축제", "석촌호수 벚꽃"]);
  assert.equal(seokchon.districtSlug, "songpa");

  const { period } = seokchon;
  assert.ok(!hasHubDates(period));
  assert.equal(getSeasonHubPeriodText(period), "2027 일정 발표 전");
  assert.equal(period.revisitOn, "2027-03-20");
  // 공개일(1/30), 지난해 축제 기간 안(2026-04-05), 올해 벚꽃철(2027-04-05) 모두 진행 전이다.
  for (const today of ["2026-12-18", "2027-01-30", "2026-04-05", "2027-04-05"]) {
    assert.equal(getSeasonHubStatus(seokchon, today), "upcoming", today);
  }
  const copy = getSeasonHubCopy(seokchon, "upcoming");
  assert.equal(copy.notice, "2027 일정 발표 전");
  assert.equal(copy.description, seokchon.description);
  assert.equal(copy.intro.length, 5);

  // 지난해 기간은 기간 칸이 아닌 "지난해(2026)" 칸이다.
  assert.equal(seokchon.previousPeriod?.label, "지난해(2026)");
  assert.equal(formatHubPeriod(seokchon.previousPeriod!), "2026년 4월 3일(금) ~ 2026년 4월 11일(토), 9일");

  const data = getSeasonHubStructuredData(KOREAN_VIEW, seokchon, copy.description);
  assert.doesNotMatch(JSON.stringify(data), /"Event"|startDate|endDate/);
});

test("the Seokchon build log stays quiet before 2027-03-20 and names the hub from that day while the period is empty", () => {
  const seokchonRevisits = (today: string) => findSeasonHubsToRevisit(today).filter((item) => item.slug === seokchon.slug);
  assert.deepEqual(seokchonRevisits("2027-03-19"), []);
  assert.deepEqual(seokchonRevisits("2027-03-20"), [
    { slug: "seokchon-cherry-blossom-festival", text: "2027 일정 발표 전", revisitOn: "2027-03-20" },
  ]);
  const lastYearTitle = "[송파구청] 아름다운 봄, 벚꽃이야기 호수벚꽃축제";
  assert.deepEqual(findSeasonHubEventCandidates([{ id: "seoul-event-157113", title: lastYearTitle }]), [
    { slug: "seokchon-cherry-blossom-festival", eventId: "seoul-event-157113", title: lastYearTitle },
  ]);
  assert.equal(findSeasonHubEventCandidates([{ id: "seoul-event-900003", title: "석촌호수벚꽃 야경 사진전" }]).length, 1);
});

test("the Seokchon tables keep 2027 and last year apart, say the year of each one-column value, and source every fact", () => {
  const comparison = seokchon.comparison!;
  assert.equal(comparison.currentLabel, "2027");
  assert.equal(comparison.previousLabel, "지난해(2026)");
  assert.deepEqual(
    comparison.tables.map((table) => [table.kind, table.heading, table.rows.length]),
    [
      ["compare", "석촌호수 벚꽃축제: 일정·장소·요금", 12],
      ["info", "가는 길·가까운 역·주차·교통 통제", 8],
      ["compare", "야간 조명", 3],
      ["info", "벚꽃 개화 시기", 7],
    ],
  );
  for (const table of comparison.tables) {
    if (table.kind === "compare") {
      for (const row of table.rows) {
        // 2027 칸에는 발표 전이거나 값이 없다. 지난해 값을 2027 칸에 쓰지 않는다.
        assert.ok(["발표 전", "-"].includes(row.current), `${row.label} 2027 is not announced`);
      }
    } else {
      for (const row of table.rows) {
        assert.ok(row.sources.length > 0, `${row.label} has a source`);
        assert.doesNotMatch(row.text, /^2026/, `${row.label} does not lead with a 2026 value`);
      }
    }
  }
  const traffic = comparison.tables[1];
  assert.ok(traffic.kind === "info");
  assert.equal(traffic.basisLabel, "연도");
  assert.ok(traffic.rows.every((row) => row.basis), "each way-to-get-there row says its year");
  const lighting = comparison.tables[2];
  assert.ok(lighting.kind === "compare");
  assert.deepEqual(lighting.rows.at(-1), { label: "점등 시간", current: "발표 전", previous: "공식 안내에서 찾지 못함", sources: [] });
});

test("the cherry blossom spots hub keeps \"벚꽃 개화시기\" in its title and opens before the 2027 bloom and festivals are announced", () => {
  // "벚꽃 개화시기"는 이 허브 키워드 가운데 검색이 가장 많다(숏티 초안).
  assert.match(cherry.title, /벚꽃 개화시기/);
  assert.equal(cherry.title, "서울 벚꽃 명소 20곳 | 벚꽃 개화시기·서울 벚꽃축제");
  assert.equal(cherry.heading, "서울 벚꽃 명소 20곳: 서울시 봄 꽃길 175선의 벚꽃길과 개화시기");
  assert.equal(getSeasonHubPath(cherry), "/seasons/seoul-cherry-blossom");
  assert.equal(cherry.eventId, undefined);
  assert.equal(cherry.eventSearchTerms, undefined, "a spot list hub has no main festival to look for");

  const { period } = cherry;
  assert.ok(!hasHubDates(period));
  assert.equal(getSeasonHubPeriodText(period), "2027 일정 발표 전");
  assert.equal(period.revisitOn, "2027-03-01");
  for (const today of ["2026-12-18", "2027-01-30", "2026-03-29", "2027-04-05"]) {
    assert.equal(getSeasonHubStatus(cherry, today), "upcoming", today);
  }
  const copy = getSeasonHubCopy(cherry, "upcoming");
  assert.equal(copy.notice, "2027 일정 발표 전");
  assert.equal(copy.description, cherry.description);
  assert.equal(copy.intro.length, 3);
  assert.equal(copy.spots.length, 20);
  assert.equal(cherry.previousPeriod, undefined);

  const data = getSeasonHubStructuredData(KOREAN_VIEW, cherry, copy.description);
  assert.deepEqual(
    data["@graph"].map((node) => node["@type"]),
    ["WebPage", "BreadcrumbList"],
  );
  assert.doesNotMatch(JSON.stringify(data), /"Event"|startDate|endDate/);
});

test("the cherry blossom hub lists 20 spots, one per district, each linking its district page and saying 2027 is not announced", () => {
  const { spots } = cherry;
  const districts = spots!.items.map((spot) => spot.districtSlug);

  assert.equal(spots!.heading, "서울 벚꽃 명소 20곳");
  assert.equal(districts.length, 20);
  assert.equal(new Set(districts).size, 20, "one spot per district");
  for (const slug of districts) {
    assert.ok(getDistrictBySlug(slug), `${slug} has a district page`);
    assert.ok(getSeasonHubsForDistrict(slug).includes(cherry), `${slug} links the cherry blossom hub`);
  }
  assert.ok(!getSeasonHubsForDistrict("gangnam").includes(cherry), "a district without a spot does not link the hub");
  for (const spot of spots!.items) {
    // 소개 문장은 종료 뒤 문장에 "2027년 안내는 발표 전입니다."를 붙인 것이다(숏티 초안).
    assert.equal(spot.text, `${spot.endedText} 2027년 안내는 발표 전입니다.`, spot.name);
    assert.doesNotMatch(spot.endedText!, /발표 전/, `${spot.name} ended text`);
    assert.doesNotMatch(spot.endedText!, FUTURE_TENSE, `${spot.name} ended text`);
    assert.equal(spot.sources[0].url, "https://www.seoul.go.kr/storyw/springflowerway/list.do", `${spot.name} cites the 175 list`);
  }
  assert.equal(
    spots!.footnote?.text,
    "꽃이 피는 날은 해마다 다릅니다. 가기 전에 기상청 날씨누리 봄꽃개화현황과 해당 구청 누리집을 확인하세요.",
  );
});

test("the cherry blossom facts table has no hours or fee row: bloom time, place, and free only where a 2026 festival was free", () => {
  assert.deepEqual(
    cherry.facts.map((fact) => fact.label),
    ["개화 시기", "장소", "개화 기준", "평년 개화일", "개화 현황", "벚꽃축제", "교통 통제", "꽃길 지도"],
  );
  assert.equal(cherry.factsHeading, "일정·개화 시기·장소");
  assert.match(cherry.facts.find((fact) => fact.label === "장소")!.text, /^서울 20개 구의 벚꽃길 20곳\(아래 목록\)/);
  // 꽃길 자체의 요금 안내는 공식 자료에 없다. "무료"는 지난해 축제를 말하는 장소 문장에만 있다.
  const texts = [
    cherry.description,
    ...cherry.intro.map((p) => p.text),
    ...cherry.facts.map((fact) => fact.text),
    ...cherry.spots!.items.map((spot) => spot.text),
  ];
  const freeSentences = texts.flatMap((text) => text.split(/(?<=\.) /)).filter((sentence) => sentence.includes("무료"));
  assert.equal(freeSentences.length, 2);
  for (const sentence of freeSentences) {
    assert.match(sentence, /^2026년 .+축제는 .+무료로 열렸습니다\.$/, sentence);
  }
});

test("the cherry blossom hub names the Yeouido and Seokchon festivals and their 2026 dates as those hubs do", () => {
  const days = ({ startDate, endDate }: { startDate: string; endDate: string }) => {
    const [, month, start] = startDate.split("-").map(Number);
    return `${month}월 ${start}일부터 ${Number(endDate.slice(8))}일까지`;
  };
  const text = cherry.spots!.items.map((spot) => spot.text).join(" ");
  const festivals = cherry.intro[2].text;

  assert.equal(getSeasonHubPeriodText(cherry.period), getSeasonHubPeriodText(seokchon.period));
  // 여의도: "2027 영등포 여의도 봄꽃축제" 허브의 지난해(2026) 기간
  const yeouidoName = yeouido.name.replace(/^2027 /, "");
  assert.ok(text.includes(`2026년 ${yeouidoName}는 ${days(yeouido.previousPeriod!)}`), "Yeouido spot");
  assert.ok(festivals.includes(`, ${yeouidoName}는 ${days(yeouido.previousPeriod!)}`), "Yeouido in the festival paragraph");
  // 석촌호수: 지난해 축제 이름 "호수벚꽃축제"와 지난해(2026) 기간
  assert.match(seokchon.description, /호수벚꽃축제/);
  assert.ok(text.includes(`2026년 호수벚꽃축제는 ${days(seokchon.previousPeriod!)}`), "Seokchon spot");
  assert.ok(festivals.includes(`석촌호수 호수벚꽃축제는 ${days(seokchon.previousPeriod!)}`), "Seokchon in the festival paragraph");
  // 세 허브는 "다른 시즌 안내"로 서로 링크한다(SeasonHubView가 다른 허브를 모두 보인다).
  for (const hub of [yeouido, seokchon]) {
    assert.ok(SEASON_HUBS.filter((other) => other.slug !== hub.slug).includes(cherry), `${hub.slug} lists the cherry hub`);
  }
});

test("the cherry blossom build log names the hub from 2027-03-01 (Seoul) while its period is empty, and never as a festival in event data", () => {
  const cherryRevisits = (today: string) => findSeasonHubsToRevisit(today).filter((item) => item.slug === cherry.slug);
  assert.deepEqual(cherryRevisits("2027-02-28"), []);
  assert.deepEqual(cherryRevisits(getTodayInSeoul(new Date("2027-02-28T14:59:59Z"))), []);
  const due = [{ slug: "seoul-cherry-blossom", text: "2027 일정 발표 전", revisitOn: "2027-03-01" }];
  assert.deepEqual(cherryRevisits(getTodayInSeoul(new Date("2027-02-28T15:00:00Z"))), due);
  assert.deepEqual(findSeasonHubsToRevisit("2027-03-01"), due, "Seokchon waits until 2027-03-20");
  assert.equal(
    formatSeasonHubRevisit(due[0]),
    '/seasons/seoul-cherry-blossom/ 허브의 다시 볼 날짜(2027-03-01)가 됐는데 기간이 아직 비어 있습니다("2027 일정 발표 전"). 공식 일정을 확인해 기간을 넣거나 다시 볼 날짜를 고쳐 주세요.',
  );
  const titles = ["2027 서울 벚꽃 명소 투어", "여의도 윤중로 벚꽃길 걷기", "벚꽃 개화시기 사진전"];
  const candidates = findSeasonHubEventCandidates(titles.map((title, i) => ({ id: `seoul-event-90010${i}`, title })));
  assert.ok(!candidates.some((candidate) => candidate.slug === cherry.slug));
});
