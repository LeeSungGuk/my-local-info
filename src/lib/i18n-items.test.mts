import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  benefitCardSourcesById,
  benefitCardTranslationItems,
  eventCardSourcesById,
  eventTranslationItems,
  foodPlaceTranslationItems,
  foodSourceSchedule,
  getItemTranslationGroups,
  postBodyTranslationItems,
  postCardSources,
  postMetaTranslationItems,
  postPageSources,
  shownFoodPlaceFields,
} from "./i18n-items.ts";
import type { Post } from "./posts.ts";

function writeJson(dir: string, file: string, value: unknown) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), JSON.stringify(value));
}

// 행사 159958은 공식 값 덮어쓰기(event-overrides.ts)가 있는 행사다.
function fixtureDataDir() {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-items-"));
  writeJson(dir, "events/index.json", {
    items: [
      { id: "seoul-event-159958", title: "서울빛초롱축제", venue: "청계천", startDate: "2026-12-11", endDate: "2027-01-31", timeText: "18:00 ~ 23:00", fee: "무료", imageUrl: "https://a.com/x.jpg" },
      { id: "seoul-event-1", title: "지난 공연", venue: "세종문화회관", startDate: "2026-11-01", endDate: "2026-11-30" },
      { id: "seoul-event-2", title: "Jazz Night", venue: "", fee: "", startDate: "2026-12-20", endDate: "2026-12-20" },
    ],
  });
  writeJson(dir, "events/items/seoul-event-159958.json", {
    id: "seoul-event-159958",
    title: "서울빛초롱축제",
    timeText: "18:00 ~ 23:00",
    inquiry: "02-3788-8168",
    description: "청계천을 따라 등불을 전시합니다.",
    program: "",
    latitude: 37.5,
  });
  writeJson(dir, "benefits/index.json", {
    items: [
      {
        id: "b1",
        title: "청년 월세 지원",
        field: "주거",
        district: "서울특별시",
        provider: "서울특별시",
        receptionAgency: "주민센터",
        deadlineText: "매월 1일~10일",
        summary: "서울특별시에서 제공하는 주거 혜택입니다. ○ 월 20만 원을 지원합니다.",
        supportSummary: "카드에 안 나오는 지원 내용",
        targetSummary: "카드에 안 나오는 대상",
      },
    ],
  });
  writeJson(dir, "food/index.json", {
    items: [{ id: "f1", name: "할머니국수", category: "한식", district: "종로구", area: "익선동", status: "영업", roadAddress: "서울특별시 종로구 수표로 1", address: "", mainMenu: "분식", phone: "02-000-0000" }],
  });
  return dir;
}

test("event sources cover today's events only, with detail fields and official override values", () => {
  const items = eventTranslationItems(fixtureDataDir(), "2026-12-18");

  assert.deepEqual(items.map((item) => item.id), ["seoul-event-159958"]);
  const sources = items[0].sources;
  assert.ok(sources.includes("청계천을 따라 등불을 전시합니다."));
  assert.ok(sources.includes("매일 18:00~23:00. 12월 31일은 다음 날 01:00까지"));
  assert.ok(sources.includes("일반 문의 02-120"));
  assert.ok(!sources.includes("18:00 ~ 23:00"), "Hangul-free values are not translated");
  assert.equal(new Set(sources).size, sources.length);
});

test("event sources leave out a sentence a removal rule drops, so it is not translated", () => {
  const dir = fixtureDataDir();
  const request =
    "기존 DDP 건축투어(https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=156552&menuNo=200110) 삭제해주시고, 새로 업로드 부탁드립니다.";
  writeJson(dir, "events/index.json", {
    items: [{ id: "seoul-event-158747", title: "DDP 건축투어 2026", startDate: "2026-01-02", endDate: "2027-12-31" }],
  });
  writeJson(dir, "events/items/seoul-event-158747.json", {
    id: "seoul-event-158747",
    title: "DDP 건축투어 2026",
    description: request,
    program: "동대문 일대의 역사를 살펴보는 투어 프로그램입니다.",
  });

  const [item] = eventTranslationItems(dir, "2026-12-18");
  assert.deepEqual(item.sources, ["DDP 건축투어 2026", "동대문 일대의 역사를 살펴보는 투어 프로그램입니다."]);
});

test("benefit sources are the card fields and the card's one-line highlight, and food sources are the place card fields", () => {
  const dir = fixtureDataDir();

  // 한 줄 소개는 요약에서 수집 문장("…에서 제공하는 … 혜택입니다.")과 글머리 기호를 뺀 글이다.
  assert.deepEqual(benefitCardTranslationItems(dir), [
    { id: "b1", sources: ["청년 월세 지원", "주거", "서울특별시", "주민센터", "매월 1일~10일", "월 20만 원을 지원합니다."] },
  ]);
  assert.deepEqual(foodPlaceTranslationItems(dir), [
    { id: "f1", sources: ["할머니국수", "한식", "종로구", "익선동", "영업", "서울특별시 종로구 수표로 1", "분식"] },
  ]);
});

test("a benefit's shown sources leave out text its card hides, and its translation sources keep it", () => {
  const dir = fixtureDataDir();
  const benefit = {
    id: "b2",
    title: "상시 지원",
    field: "주거",
    receptionAgency: "접수기관 정보 없음",
    deadlineText: "상시신청(예산 소진 시까지)",
    isAlwaysOpen: true,
    summary: "",
  };
  writeJson(dir, "benefits/index.json", {
    items: [benefit, { ...benefit, id: "b3", isAlwaysOpen: false, receptionAgency: "주민센터" }],
  });

  // 상시 신청 카드는 마감 글 대신 "상시신청"을, 접수 기관이 "정보 없음"이면 칸을 숨긴다.
  assert.deepEqual(benefitCardSourcesById(dir), new Map([
    ["b2", ["상시 지원", "주거"]],
    ["b3", ["상시 지원", "주거", "주민센터", "상시신청(예산 소진 시까지)"]],
  ]));
  assert.ok(benefitCardTranslationItems(dir).every((item) => item.sources.includes("상시신청(예산 소진 시까지)")));
});

test("event card sources are today's event list card text, without the fee of a free event", () => {
  const dir = fixtureDataDir();
  const event = { title: "빛 축제", category: "축제", district: "종로구", venue: "광장", summary: "", fee: "무료", startDate: "2026-12-01", endDate: "2026-12-31" };
  writeJson(dir, "events/index.json", {
    items: [
      { ...event, id: "e1", isFree: true },
      { ...event, id: "e2", isFree: false, fee: "성인 1만 원" },
      { ...event, id: "e3", endDate: "2026-12-10" },
    ],
  });

  assert.deepEqual(eventCardSourcesById(dir, "2026-12-18"), new Map([
    ["e1", ["빛 축제", "축제", "종로구", "광장"]],
    ["e2", ["빛 축제", "축제", "종로구", "광장", "성인 1만 원"]],
  ]));
});

const post = {
  slug: "2026-12-01-test",
  title: "서울 겨울 산책",
  cardTitle: "겨울 산책 코스",
  summary: "추운 날 걷기 좋은 길",
  category: "코스",
  tags: ["겨울", "산책", "walk"],
  coverAlt: "눈 덮인 길",
  sourceNote: "",
  sourceId: "test",
  content: "## 첫 길\n\n본문입니다.",
} as Post;

test("blog sources split card and header text from the Markdown body", () => {
  assert.deepEqual(postMetaTranslationItems([post]), [
    { id: post.slug, sources: ["서울 겨울 산책", "겨울 산책 코스", "추운 날 걷기 좋은 길", "코스", "겨울", "산책", "눈 덮인 길"] },
  ]);
  assert.deepEqual(postBodyTranslationItems([post]), [{ id: post.slug, sources: ["## 첫 길\n\n본문입니다."] }]);
});

test("a blog card needs its card title, summary, category and tags, and a post page needs what it shows and its body", () => {
  assert.deepEqual(postCardSources(post), ["겨울 산책 코스", "추운 날 걷기 좋은 길", "코스", "겨울", "산책"]);
  // 표지 그림이 없으면 그림 설명이 보이지 않는다. 원문 링크가 있으면 출처 메모가 보이지 않는다.
  assert.deepEqual(postPageSources({ ...post, sourceNote: "출처 메모", sourceUrl: "" }), [
    "서울 겨울 산책",
    "추운 날 걷기 좋은 길",
    "코스",
    "겨울",
    "산책",
    "출처 메모",
    "## 첫 길\n\n본문입니다.",
  ]);
  assert.deepEqual(postPageSources({ ...post, coverImage: "/blog-covers/test.svg", sourceNote: "출처 메모", sourceUrl: "https://seoul.go.kr" }), [
    "서울 겨울 산책",
    "추운 날 걷기 좋은 길",
    "코스",
    "겨울",
    "산책",
    "눈 덮인 길",
    "## 첫 길\n\n본문입니다.",
  ]);
});

test("a food place card shows the road address when there is one, otherwise the lot address, and never the main menu", () => {
  assert.deepEqual(shownFoodPlaceFields({ roadAddress: "서울특별시 종로구 수표로 1" }), [
    "name",
    "category",
    "district",
    "area",
    "status",
    "roadAddress",
  ]);
  assert.deepEqual(shownFoodPlaceFields({ roadAddress: "" }), ["name", "category", "district", "area", "status", "address"]);
});

test("the food collection schedule is translated with the food places", () => {
  const dir = fixtureDataDir();
  writeJson(dir, "food/index.json", { source: { syncSchedule: "매일 오전 7시 30분" }, items: [] });

  assert.equal(foodSourceSchedule(dir), "매일 오전 7시 30분");
  assert.deepEqual(foodPlaceTranslationItems(dir), [{ id: "source", sources: ["매일 오전 7시 30분"] }]);
});

test("item groups come in translation order and only the blog body is Markdown", () => {
  const groups = getItemTranslationGroups({ dataDir: fixtureDataDir(), today: "2026-12-18", posts: [post] });

  assert.deepEqual(
    groups.map((group) => [group.group, group.markdown ?? false, group.items.length]),
    [
      ["events", false, 1],
      ["benefit-cards", false, 1],
      ["food-places", false, 1],
      ["blog-meta", false, 1],
      ["blog-body", true, 1],
    ],
  );
});
