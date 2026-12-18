import assert from "node:assert/strict";
import test from "node:test";
import { getBenefitHighlight } from "./benefit-utils.ts";
import type { FoodPlace } from "./food.ts";
import { postCardSources, postPageSources } from "./i18n-items.ts";
import { getForeignPages } from "./i18n-pages.ts";
import { buildLocalizedSearchIndex } from "./i18n-search.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";
import { getLocaleView } from "./i18n-view.ts";
import { getAllPosts, type Post } from "./posts.ts";
import type { PublicBenefitSummary } from "./public-benefits.ts";
import type { SeoulEventSummary } from "./seoul-events.ts";

const HANGUL = /[\uAC00-\uD7A3]/;
const TODAY = "2026-12-18";

const EVENT = {
  id: "e1",
  title: "서울 빛 축제",
  category: "축제",
  district: "종로구",
  venue: "광화문광장",
  startDate: "2026-12-10",
  endDate: "2026-12-31",
  fee: "",
  isFree: true,
  summary: "겨울 밤 축제",
} as SeoulEventSummary;
const BENEFIT = {
  id: "b1",
  title: "청년 교통비",
  field: "생활안정",
  district: "성동구",
  provider: "서울특별시 성동구",
  receptionAgency: "성동구청",
  deadlineText: "2026-12-01까지",
  deadlineSortKey: "2026-12-01",
  isAlwaysOpen: false,
  summary: "청년에게 교통비를 드립니다.",
  supportSummary: "",
  targetSummary: "청년",
  updatedAt: "2026-12-16",
} as PublicBenefitSummary;
const PLACE = {
  id: "f1",
  name: "할머니국수",
  category: "한식",
  district: "종로구",
  area: "익선동",
  status: "영업",
  roadAddress: "서울특별시 종로구 수표로 1",
  address: "서울특별시 종로구 관수동 1",
  mainMenu: "분식",
  licenseDate: "2020-01-02",
  updatedAt: "2026-12-01",
} as FoodPlace;
const POST = {
  slug: "p1",
  title: "서울 산책 길 모음",
  cardTitle: "산책 길",
  date: "2026-12-11",
  updatedAt: "",
  summary: "걷기 좋은 길",
  category: "여행",
  tags: ["산책"],
} as Post;

const SOURCES = [
  ...["서울 빛 축제", "축제", "종로구", "광화문광장", "겨울 밤 축제"],
  ...["청년 교통비", "생활안정", "성동구", "서울특별시 성동구", "성동구청", "2026-12-01까지", getBenefitHighlight(BENEFIT)],
  ...["할머니국수", "한식", "익선동", "영업", "서울특별시 종로구 수표로 1"],
  ...postCardSources(POST),
];

function buildIndex() {
  return buildLocalizedSearchIndex(getLocaleView("en", getForeignPages()), {
    events: [EVENT, { ...EVENT, id: "e2", title: "번역 없는 행사" }],
    benefits: [BENEFIT, { ...BENEFIT, id: "b2", title: "번역 없는 혜택" }],
    foodPlaces: [PLACE, { ...PLACE, id: "f2", name: "번역 없는 식당" }],
    posts: [POST, { ...POST, slug: "p2", cardTitle: "번역 없는 글" }],
    today: TODAY,
    generatedAt: "2026-12-16T22:41:33.311Z",
  });
}

test("a foreign search index holds only items whose shown text is translated, in the Korean type order", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture(
    { en: ["site.", "chrome.", "nav.", "footer.", "language.", "search.", "card."] },
    { en: SOURCES },
  );
  const index = buildIndex();

  assert.deepEqual(
    index.items.map((item) => [item.type, item.id]),
    [
      ["event", "e1"],
      ["benefit", "b1"],
      ["food", "f1"],
      ["blog", "p1"],
    ],
  );
  assert.deepEqual(index.counts, { event: 1, benefit: 1, food: 1, blog: 1 });
  assert.equal(index.generatedAt, "2026-12-16T22:41:33.311Z");

  // 화면에 보이는 글과 검색어는 모두 번역문이다(번역문은 "[en] 원문" 꼴). 음식점 지도 검색은 한국어 주소로 한다.
  for (const item of index.items) {
    const shown = [item.typeLabel, item.title, item.summary, item.category, item.district, item.provider, item.venue, item.dateLabel, ...item.tags, ...item.keywords];
    for (const text of shown) {
      if (HANGUL.test(text)) assert.ok(text.split(" · ").every((part) => part.startsWith("[en] ")), `${item.id}: ${text}`);
    }
  }
  const [event, benefit, food, post] = index.items;
  assert.equal(event.title, "[en] 서울 빛 축제");
  assert.equal(event.typeLabel, "[en] 행사");
  assert.equal(event.district, "[en] 종로구");
  assert.doesNotMatch(event.dateLabel, HANGUL);
  assert.equal(event.isActive, true);
  assert.ok(event.tags.includes("[en] 무료"));
  assert.equal(benefit.summary, `[en] ${getBenefitHighlight(BENEFIT)}`);
  assert.equal(benefit.venue, "[en] 성동구청");
  assert.equal(benefit.dateLabel, "[en] 2026-12-01까지");
  assert.equal(benefit.isActive, false);
  assert.equal(food.venue, "[en] 서울특별시 종로구 수표로 1");
  assert.equal(food.isExternal, true);
  assert.match(food.href, /^https:\/\/map\.kakao\.com\/link\/search\//);
  assert.equal(post.title, "[en] 산책 길");
  assert.equal(post.provider, "Seoulcity");
  assert.equal(post.dateLabel, "Dec 11, 2026");
});

test("foreign search results link to the foreign page when it exists and to the Korean page otherwise", () => {
  // 블로그 글 외국어판은 본문까지 번역된 글만 생긴다(i18n-pages.ts). 행사·혜택 상세는 외국어판이 없다.
  const post = getAllPosts()[0];
  process.env.I18N_DATA_DIR = writeTranslationFixture(
    { en: ["site.", "chrome.", "nav.", "footer.", "language.", "search.", "card.", "blog."] },
    { en: [...SOURCES, ...postPageSources(post), ...postCardSources(post)] },
  );
  const view = getLocaleView("en", getForeignPages());
  const index = buildLocalizedSearchIndex(view, {
    events: [EVENT],
    benefits: [BENEFIT],
    foodPlaces: [],
    posts: [post, POST],
    today: TODAY,
    generatedAt: "",
  });

  assert.deepEqual(
    index.items.map((item) => item.href),
    ["/events/e1", "/benefits/b1", `/en/blog/${post.slug}/`, "/blog/p1"],
  );
});

test("foreign search terms carry translated hidden fields like the Korean index and drop untranslated ones", () => {
  const event = { ...EVENT, organizer: "서울문화재단", target: "누구나", fee: "" } as SeoulEventSummary;
  const benefit = { ...BENEFIT, providerType: "구청", inquiry: ["02-120"] } as PublicBenefitSummary;
  const post = { ...POST, content: "## 길 안내\n\n**북악산** 둘레길을 걷습니다." } as Post;
  process.env.I18N_DATA_DIR = writeTranslationFixture(
    { en: ["site.", "chrome.", "nav.", "footer.", "language.", "search.", "card."] },
    { en: [...SOURCES, "서울문화재단", "분식", post.content] },
  );
  const index = buildLocalizedSearchIndex(getLocaleView("en", getForeignPages()), {
    events: [event],
    benefits: [benefit],
    foodPlaces: [PLACE],
    posts: [post],
    today: TODAY,
    generatedAt: "",
  });
  const [eventItem, benefitItem, foodItem, postItem] = index.items;

  // 행사: 번역된 주최는 제공처와 검색어에 들어가고, 번역이 없는 대상("누구나")은 빠진다.
  assert.equal(eventItem.provider, "[en] 서울문화재단");
  assert.ok(eventItem.keywords.includes("[en] 서울문화재단"));
  assert.ok(eventItem.keywords.includes("[en] 겨울 밤 축제"));
  assert.ok(!eventItem.keywords.some((keyword) => keyword.includes("누구나")));
  // 혜택: 번역 원문이 아닌 칸은 한글이 있으면 빠지고, 한글이 없는 전화번호는 남는다.
  assert.ok(!benefitItem.tags.some((tag) => HANGUL.test(tag) && !tag.startsWith("[en] ")));
  assert.ok(benefitItem.keywords.includes("02-120"));
  // 음식점: 카드에 없는 대표 메뉴도 번역이 있으면 태그와 검색어에 들어간다.
  assert.ok(foodItem.tags.includes("[en] 분식"));
  assert.ok(foodItem.keywords.includes("[en] 분식"));
  // 글: 본문 번역이 있으면 Markdown 기호를 뺀 앞부분을 검색어에 넣는다(한국어 목록과 같다).
  assert.ok(postItem.keywords.includes("[en] 길 안내 북악산 둘레길을 걷습니다."));
  for (const item of index.items) {
    for (const keyword of item.keywords) {
      if (HANGUL.test(keyword)) assert.ok(keyword.startsWith("[en] "), `${item.id}: ${keyword}`);
    }
  }
});
