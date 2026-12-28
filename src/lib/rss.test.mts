import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRssXml,
  collectRssItems,
  escapeXml,
  formatRssDate,
  formatRssDay,
  markdownToText,
  type RssEvent,
  type RssPost,
  type RssSeasonHub,
} from "./rss.ts";
import { getSeasonHubBySlug, SEASON_HUBS, type HubDatedPeriod } from "./season-hubs.ts";

const TODAY = "2026-12-14";

function makeEvent(id: string, overrides: Partial<RssEvent> = {}): RssEvent {
  return {
    id,
    title: `행사 ${id}`,
    summary: `${id} 요약`,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    timeText: "10:00~18:00",
    venue: "서울광장",
    fee: " 무료",
    target: "누구나",
    description: "",
    registeredAt: "2026-12-10",
    ...overrides,
  };
}

function makePost(slug: string, date: string): RssPost {
  return { slug, title: `글 ${slug}`, date, content: "## 소제목\n\n본문 **강조**와 [공식 안내](https://www.seoul.go.kr/)." };
}

const hub: RssSeasonHub & { period: HubDatedPeriod } = {
  slug: "test-hub",
  name: "시험 허브",
  title: "시험 허브 일정",
  period: { confirmed: true, startDate: "2026-12-01", endDate: "2027-01-31", sources: [] },
  place: "청계천",
  description: "시험 허브 설명입니다.",
  intro: [{ text: "진행 중 문단", endedText: "끝난 문단", sources: [] }],
  facts: [{ label: "시간", text: "18:00~23:00", sources: [] }],
  checkedAt: "2026-12-05",
};

test("ended events and ended season hubs stay out of the feed", () => {
  const items = collectRssItems({
    posts: [],
    events: [
      makeEvent("seoul-event-1"),
      makeEvent("seoul-event-2", { startDate: "2026-12-01", endDate: "2026-12-13" }),
      makeEvent("seoul-event-3", { startDate: "2026-12-14", endDate: "" }),
    ],
    hubs: [hub, { ...hub, slug: "ended-hub", period: { ...hub.period, endDate: "2026-12-13" } }],
    today: TODAY,
  });

  assert.deepEqual(
    items.map((item) => item.link),
    [
      "https://seoulcities.net/events/seoul-event-1/",
      "https://seoulcities.net/events/seoul-event-3/",
      "https://seoulcities.net/seasons/test-hub/",
    ],
  );
});

test("each kind keeps only its newest items and the feed is newest first", () => {
  const items = collectRssItems(
    {
      posts: [makePost("a", "2026-12-12"), makePost("b", "2026-12-14"), makePost("c", "2026-12-13")],
      events: [
        makeEvent("seoul-event-old", { registeredAt: "2026-11-01" }),
        makeEvent("seoul-event-new", { registeredAt: "2026-12-13" }),
      ],
      hubs: [hub],
      today: TODAY,
    },
    { season: 1, post: 2, event: 1 },
  );

  assert.deepEqual(
    items.map(({ kind, publishedOn }) => `${kind} ${publishedOn}`),
    ["post 2026-12-14", "post 2026-12-13", "event 2026-12-13", "season 2026-12-05"],
  );
});

test("items without a usable date are skipped instead of getting a broken pubDate", () => {
  const items = collectRssItems({
    posts: [makePost("no-date", "")],
    events: [makeEvent("seoul-event-1", { registeredAt: "2026/12/10" })],
    hubs: [],
    today: TODAY,
  });

  assert.equal(items.length, 0);
});

test("item text is the page body: post body without markdown, event facts, hub paragraphs", () => {
  const [post] = collectRssItems({ posts: [makePost("a", "2026-12-14")], events: [], hubs: [], today: TODAY });
  assert.equal(post.description, "소제목\n\n본문 강조와 공식 안내.");

  const [event] = collectRssItems({ posts: [], events: [makeEvent("seoul-event-1")], hubs: [], today: TODAY });
  assert.equal(
    event.description,
    "seoul-event-1 요약\n일정: 2026-12-01 ~ 2026-12-31\n시간: 10:00~18:00\n장소: 서울광장\n요금: 무료\n대상: 누구나",
  );

  const [season] = collectRssItems({ posts: [], events: [], hubs: [hub], today: TODAY });
  assert.match(season.description, /^시험 허브 설명입니다\.\n/);
  assert.match(season.description, /진행 중 문단/);
  assert.match(season.description, /시간: 18:00~23:00/);
  assert.doesNotMatch(season.description, /끝난 문단/);

  const details = [{ label: "홍길동", text: "시험 소개" }];
  const [withDetails] = collectRssItems({
    posts: [],
    events: [],
    hubs: [{ ...hub, facts: [{ label: "타종 인사", text: "시민대표", details, sources: [] }] }],
    today: TODAY,
  });
  assert.match(withDetails.description, /타종 인사: 시민대표\n홍길동: 시험 소개/);
});

test("real season hubs that have not ended are in the feed with their page urls", () => {
  const items = collectRssItems({ posts: [], events: [], hubs: SEASON_HUBS, today: TODAY });

  assert.ok(items.length > 0);
  for (const item of items) {
    assert.equal(item.kind, "season");
    assert.match(item.link, /^https:\/\/seoulcities\.net\/seasons\/[a-z0-9-]+\/$/);
    assert.ok(item.description.length > 100);
  }
  // 일정 발표 전 허브만 끝나지 않고 남는다(다시 볼 날짜부터 빌드 로그가 알린다).
  assert.deepEqual(
    collectRssItems({ posts: [], events: [], hubs: SEASON_HUBS, today: "2099-01-01" }).map((item) => item.link),
    ["https://seoulcities.net/seasons/seokchon-cherry-blossom-festival/", "https://seoulcities.net/seasons/seoul-cherry-blossom/"],
  );
});

test("a planned-period hub carries its memo and comparison rows into the feed, as on the page", () => {
  const yeouido = getSeasonHubBySlug("yeouido-spring-flower-festival")!;
  const [item] = collectRssItems({ posts: [], events: [], hubs: [yeouido], today: TODAY });
  const lines = item.description.split("\n");

  assert.ok(lines.includes("일정: 2027년 4월 1일(목) ~ 2027년 4월 5일(월) (예정, 개화 시기에 따라 바뀔 수 있음)"));
  assert.ok(lines.includes("일정: 2027 확정 발표 전. 주최 측 예정: 2027-04-01(목) ~ 04-05(월). 벚꽃 개화 시기에 따라 바뀔 수 있음 / 지난해(2026) 2026-04-03(금) ~ 04-07(화), 5일"));
  const labels = yeouido.comparison!.tables.flatMap((table) => table.rows.map((row) => row.label));
  for (const label of labels) {
    assert.ok(lines.some((line) => line.startsWith(`${label}: 2027 `)), `${label} is in the feed`);
  }
  assert.ok(lines.includes(yeouido.comparison!.tables[2].footnote!.text));

  const [confirmed] = collectRssItems({ posts: [], events: [], hubs: [hub], today: TODAY });
  assert.doesNotMatch(confirmed.description, /^일정: /m, "a confirmed hub keeps its old feed text");
});

test("a hub with no announced schedule carries its notice and one-column table rows into the feed, and no dates", () => {
  const undated: RssSeasonHub = {
    ...hub,
    slug: "undated-hub",
    period: { confirmed: false, text: "2027 일정 발표 전", revisitOn: "2027-03-20", sources: [] },
    comparison: {
      currentLabel: "2027",
      previousLabel: "지난해(2026)",
      tables: [
        { kind: "compare", heading: "일정", rows: [{ label: "기간", current: "발표 전", previous: "2026-04-03 ~ 04-11", sources: [] }] },
        {
          kind: "info",
          heading: "가는 길",
          basisLabel: "연도",
          rows: [
            { label: "가까운 역", text: "잠실역", basis: "2024년 서울시 자료", sources: [] },
            { label: "위치", text: "잠실동", sources: [] },
          ],
          footnote: { text: "표 아래 메모", sources: [] },
        },
      ],
    },
  };
  // 날짜가 없으면 끝나지 않으므로 먼 날에도 피드에 있다.
  for (const today of [TODAY, "2099-01-01"]) {
    const [item] = collectRssItems({ posts: [], events: [], hubs: [undated], today });
    const lines = item.description.split("\n");
    assert.ok(lines.includes("2027 일정 발표 전"), today);
    assert.ok(lines.includes("기간: 2027 발표 전 / 지난해(2026) 2026-04-03 ~ 04-11"));
    assert.ok(lines.includes("가까운 역: 잠실역 (연도 2024년 서울시 자료)"));
    assert.ok(lines.includes("위치: 잠실동"));
    assert.ok(lines.includes("표 아래 메모"));
    assert.doesNotMatch(item.description, /^일정: /m);
  }
});

test("a spot list carries each spot and the note under the list into the feed", () => {
  const withSpots: RssSeasonHub = {
    ...hub,
    slug: "spot-list-hub",
    spots: {
      heading: "시험 명소",
      items: [{ name: "시험 명소 1", districtSlug: "songpa", text: "진행 중 장소 문장", endedText: "끝난 장소 문장", sources: [] }],
      footnote: { text: "꽃이 피는 날은 해마다 다릅니다.", sources: [] },
    },
  };
  const [item] = collectRssItems({ posts: [], events: [], hubs: [withSpots], today: TODAY });
  const lines = item.description.split("\n");

  assert.ok(lines.includes("시험 명소 1: 진행 중 장소 문장"));
  assert.equal(lines.at(-1), "꽃이 피는 날은 해마다 다릅니다.");
  const [plain] = collectRssItems({ posts: [], events: [], hubs: [hub], today: TODAY });
  assert.doesNotMatch(plain.description, /해마다 다릅니다/, "a hub without a spot list has no note");
});

test("the Seokchon hub is in the feed with its notice, its comparison rows and its one-column rows with their year", () => {
  const seokchon = getSeasonHubBySlug("seokchon-cherry-blossom-festival")!;
  const [item] = collectRssItems({ posts: [], events: [], hubs: [seokchon], today: TODAY });
  const lines = item.description.split("\n");

  assert.ok(lines.includes("2027 일정 발표 전"));
  assert.ok(lines.includes("행사명: 2027 발표 전 / 지난해(2026) 아름다운 봄, 벚꽃이야기 호수벚꽃축제(2026 호수벚꽃축제)"));
  assert.ok(
    lines.includes(
      "가까운 역: 잠실역(2·8호선), 석촌역(8·9호선). 서울시가 석촌호수 벚꽃축제 때 혼잡·안전 관리 대상으로 정한 역 (연도 2024년 서울시 자료)",
    ),
  );
  assert.ok(lines.includes("평년: 개화 4월 8일, 만발 4월 10일"));
  assert.doesNotMatch(item.description, /^일정: /m);
});

test("the cherry blossom spots hub is in the feed with its notice, facts, 20 spots and the note under them", () => {
  const cherry = getSeasonHubBySlug("seoul-cherry-blossom")!;
  const [item] = collectRssItems({ posts: [], events: [], hubs: [cherry], today: TODAY });
  const lines = item.description.split("\n");

  assert.ok(lines.includes("2027 일정 발표 전"));
  assert.ok(lines.some((line) => line.startsWith("개화 시기: 2027년 서울 벚꽃 개화 예상은 발표 전")));
  assert.ok(!lines.some((line) => /^(시간|요금): /.test(line)), "no hours or fee line");
  assert.equal(lines.filter((line) => line.endsWith("2027년 안내는 발표 전입니다.")).length, 20);
  assert.equal(lines.at(-1), cherry.spots!.footnote!.text);
  assert.doesNotMatch(item.description, /^일정: /m);
});

test("pubDate uses RFC 822 in Korea time", () => {
  assert.equal(formatRssDay("2026-12-14"), "Mon, 14 Dec 2026 00:00:00 +0900");
  assert.equal(formatRssDate(new Date("2026-12-13T15:30:05Z")), "Mon, 14 Dec 2026 00:30:05 +0900");
  assert.equal(formatRssDay("2027-01-01"), "Fri, 01 Jan 2027 00:00:00 +0900");
});

test("markdown symbols are removed but link text and paragraphs stay", () => {
  assert.equal(
    markdownToText("# 제목\n\n- [서울상상나라](https://example.com/)\n- **무료** 입장\n\n\n\n---\n끝"),
    "제목\n\n- 서울상상나라\n- 무료 입장\n\n끝",
  );
});

test("xml text is escaped and control characters are dropped", () => {
  assert.equal(escapeXml(`A&B <b>"x"</b> 'y'\u0001\u000B`), "A&amp;B &lt;b&gt;&quot;x&quot;&lt;/b&gt; &apos;y&apos;");
  assert.equal(escapeXml("줄\n바꿈\t탭"), "줄\n바꿈\t탭");
});

test("feed has the RSS 2.0 channel and one full item per entry", () => {
  const items = collectRssItems({
    posts: [makePost("a&b", "2026-12-14")],
    events: [makeEvent("seoul-event-1", { title: "<무료> 공연 & 전시" })],
    hubs: [],
    today: TODAY,
  });
  const xml = buildRssXml(items, new Date("2026-12-14T00:00:00Z"));

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<rss version="2\.0">\n<channel>\n/);
  assert.match(xml, /<title>서울시티<\/title>\n<link>https:\/\/seoulcities\.net\/<\/link>\n<description>[^<]+<\/description>/);
  assert.match(xml, /<lastBuildDate>Mon, 14 Dec 2026 09:00:00 \+0900<\/lastBuildDate>/);
  assert.equal(xml.match(/<item>/g)?.length, 2);
  assert.match(xml, /<title>&lt;무료&gt; 공연 &amp; 전시<\/title>/);
  assert.match(
    xml,
    /<link>https:\/\/seoulcities\.net\/blog\/a&amp;b\/<\/link>[\s\S]*<pubDate>Mon, 14 Dec 2026 00:00:00 \+0900<\/pubDate><guid>https:\/\/seoulcities\.net\/blog\/a&amp;b\/<\/guid>/,
  );
  assert.ok(xml.endsWith("</channel>\n</rss>\n"));
});
