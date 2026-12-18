import assert from "node:assert/strict";
import test from "node:test";
import { getBenefitHighlight } from "./benefit-utils.ts";
import { getForeignPages } from "./i18n-pages.ts";
import { searchPageSources } from "./i18n-sources.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";
import {
  benefitFilterLabels,
  getLocaleView,
  localizeBenefitCard,
  localizeBenefitList,
  localizedSearchHref,
  localizeEventListItem,
  localizeFields,
  localizeFoodPlace,
  localizeFoodPlaces,
  localizeItems,
  localizePostCards,
  localizeSeasonHubCards,
  pickMessages,
  POST_CARD_FIELDS,
  POST_COVER_CARD_FIELDS,
  RELATED_POST_CARD_FIELDS,
} from "./i18n-view.ts";
import type { FoodPlace } from "./food.ts";
import { getSeasonHubBySlug, SEASON_HUB_STATUS_LABELS } from "./season-hubs.ts";
import type { Post } from "./posts.ts";

const EVENT = { id: "e1", title: "서울 빛 축제", category: "축제", district: "종로구", venue: "DDP", tags: ["야간", "무료"] };
const FIELDS = ["title", "category", "district", "venue", "tags"] as const;

function useSources(sources: readonly string[]) {
  process.env.I18N_DATA_DIR = writeTranslationFixture({}, { en: sources });
}

test("Korean keeps the item, the text, and the address as they are", () => {
  useSources([]);
  const view = getLocaleView("ko");

  assert.equal(localizeFields("ko", EVENT, FIELDS), EVENT);
  assert.equal(view.ts("종로구"), "종로구");
  assert.equal(view.href("/events?district=종로구"), "/events?district=종로구");
  assert.equal(view.isKorean, true);
});

test("a foreign item translates its Hangul fields and leaves fields without Hangul alone", () => {
  useSources(["서울 빛 축제", "축제", "종로구", "야간", "무료"]);

  assert.deepEqual(localizeFields("en", EVENT, FIELDS), {
    id: "e1",
    title: "[en] 서울 빛 축제",
    category: "[en] 축제",
    district: "[en] 종로구",
    venue: "DDP",
    tags: ["[en] 야간", "[en] 무료"],
  });
});

test("an item with any untranslated shown field is left out of foreign lists", () => {
  useSources(["서울 빛 축제", "축제", "종로구", "야간"]);

  assert.equal(localizeFields("en", EVENT, FIELDS), null);
  assert.deepEqual(localizeItems("en", [EVENT, { ...EVENT, id: "e2", tags: [] }], FIELDS).map((item) => item.id), ["e2"]);
});

test("benefit cards also need their one-line highlight translated", () => {
  const benefit = {
    id: "b1",
    title: "청년 월세 지원",
    field: "주거",
    district: "종로구",
    deadlineText: "",
    isAlwaysOpen: false,
    summary: "종로구에서 제공하는 주거 혜택입니다. ○ 월 20만 원을 지원합니다.",
    supportSummary: "",
  };
  useSources(["청년 월세 지원", "주거", "종로구"]);
  assert.equal(localizeBenefitCard("en", benefit), null);

  useSources(["청년 월세 지원", "주거", "종로구", getBenefitHighlight(benefit)]);
  assert.equal(localizeBenefitCard("en", benefit)?.highlight, "[en] 월 20만 원을 지원합니다.");
  assert.equal(localizeBenefitCard("ko", benefit)?.highlight, "월 20만 원을 지원합니다.");
});

test("an always-open benefit card does not need its unshown deadline text translated", () => {
  const benefit = {
    id: "b2",
    title: "청년 월세 지원",
    field: "주거",
    district: "종로구",
    deadlineText: "상시신청(예산 소진 시까지)",
    isAlwaysOpen: true,
    summary: "",
    supportSummary: "월 20만 원을 지원합니다.",
  };
  useSources(["청년 월세 지원", "주거", "종로구", getBenefitHighlight(benefit)]);

  assert.equal(localizeBenefitCard("en", benefit)?.title, "[en] 청년 월세 지원");
  assert.equal(localizeBenefitCard("en", { ...benefit, isAlwaysOpen: false }), null);
});

test("post cards need only the text they show translated", () => {
  const post = { slug: "p1", title: "서울 산책", summary: "걷기 좋은 길", category: "여행", coverAlt: "한강 다리", tags: ["산책"] };
  useSources(["서울 산책", "걷기 좋은 길", "여행"]);

  assert.equal(localizeFields("en", post, POST_CARD_FIELDS)?.tags[0], "산책");
  assert.equal(localizeFields("en", post, POST_COVER_CARD_FIELDS), null);
});

test("blog cards carry the card title, and a foreign list keeps only posts whose card text is translated", () => {
  const posts = [
    { slug: "p1", title: "서울 산책 길 모음", cardTitle: "산책 길", sourceId: "p1", summary: "걷기 좋은 길", category: "여행", tags: ["산책"] },
    { slug: "p2", title: "서울 시장", cardTitle: "시장 구경", sourceId: "p2", summary: "시장 골목", category: "여행", tags: ["시장"] },
  ] as Post[];
  useSources(["산책 길", "걷기 좋은 길", "여행", "산책", "시장 구경", "시장 골목"]);

  assert.deepEqual(localizePostCards("ko", posts).map((post) => post.cardTitle), ["산책 길", "시장 구경"]);
  // 글 제목은 카드에 보이지 않으므로 번역이 없어도 된다. p2는 태그 "시장"이 번역되지 않았다.
  assert.deepEqual(
    localizePostCards("en", posts).map((post) => [post.slug, post.cardTitle, post.tags]),
    [["p1", "[en] 산책 길", ["[en] 산책"]]],
  );
  // 관련 글 카드는 카드 제목과 요약만 보여 준다.
  assert.deepEqual(localizePostCards("en", posts, RELATED_POST_CARD_FIELDS).map((post) => post.slug), ["p1", "p2"]);
});

test("a foreign food place needs only its shown fields translated, and the place list keeps the original ids", () => {
  const place = {
    id: "f1",
    name: "할머니국수",
    category: "한식",
    district: "종로구",
    area: "익선동",
    status: "영업",
    roadAddress: "서울특별시 종로구 수표로 1",
    address: "서울특별시 종로구 관수동 1",
    mainMenu: "분식",
  } as FoodPlace;
  useSources(["할머니국수", "한식", "종로구", "익선동", "영업", "서울특별시 종로구 수표로 1"]);

  assert.equal(localizeFoodPlace("en", place)?.roadAddress, "[en] 서울특별시 종로구 수표로 1");
  assert.equal(localizeFoodPlace("en", place)?.address, "서울특별시 종로구 관수동 1");
  assert.equal(localizeFoodPlace("en", { ...place, roadAddress: "" }), null);
  assert.deepEqual([...(localizeFoodPlaces("en", [place, { ...place, id: "f2", name: "새 식당" }])?.keys() ?? [])], ["f1"]);
  assert.equal(localizeFoodPlaces("ko", [place]), null);
});

test("search links use the translated query only when that language has its own search page", () => {
  // 영어는 통합 검색이 있고 일본어는 없다. 일본어도 검색어 번역은 있다.
  process.env.I18N_DATA_DIR = writeTranslationFixture(
    { en: ["site.", "chrome.", "nav.", "footer.", "language.", "search.", "card."], ja: ["site.", "chrome.", "nav.", "footer.", "language."] },
    { en: [...searchPageSources(), "공원 산책", "익선동"], ja: ["공원 산책", "익선동"] },
  );
  const pages = getForeignPages();

  assert.equal(localizedSearchHref(getLocaleView("ko", pages), "공원 산책"), `/search?q=${encodeURIComponent("공원 산책")}`);
  assert.equal(localizedSearchHref(getLocaleView("en", pages), "공원 산책"), `/en/search/?q=${encodeURIComponent("[en] 공원 산책")}`);
  // 일본어 검색이 없으면 한국어 검색에 한국어 검색어로 간다. 번역된 검색어로는 한국어 글을 찾지 못한다.
  assert.equal(localizedSearchHref(getLocaleView("ja", pages), "공원 산책"), `/search?q=${encodeURIComponent("공원 산책")}`);
  // 구 페이지처럼 한국어 검색어와 번역할 글이 다를 때
  const ja = getLocaleView("ja", pages);
  const en = getLocaleView("en", pages);
  assert.equal(localizedSearchHref(ja, "서울 익선동", ja.ts("익선동")), `/search?q=${encodeURIComponent("서울 익선동")}`);
  assert.equal(localizedSearchHref(en, "서울 익선동", en.ts("익선동")), `/en/search/?q=${encodeURIComponent("[en] 익선동")}`);
});

test("foreign links go to the foreign page when it exists and to the Korean page otherwise", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture({ en: ["site.", "chrome.", "nav.", "footer.", "language.", "about."] });
  const view = getLocaleView("en", getForeignPages());

  assert.equal(view.href("/about"), "/en/about/");
  assert.equal(view.href("/districts/jongno"), "/districts/jongno");
  assert.equal(view.langTag, "en");
});

test("event list items keep the Korean district for filters and carry the label, link, indoor flag, and period", () => {
  const event = {
    id: "e1",
    title: "서울 빛 축제",
    category: "축제",
    district: "종로구",
    venue: "DDP",
    summary: "밤에 걷는 빛 축제",
    fee: "성인 1만 원",
    isFree: false,
    startDate: "2026-12-11",
    endDate: "2027-01-31",
  };
  const extras = { href: "/en/events/e1/", isIndoor: true, noSchedule: "No schedule" };
  useSources(["서울 빛 축제", "축제", "종로구", "밤에 걷는 빛 축제"]);
  assert.equal(localizeEventListItem("en", event, extras), null);
  // 무료 행사 카드는 요금 대신 "무료" 글자를 보여 주므로 요금 번역이 없어도 남고 요금 칸은 빈다.
  assert.equal(localizeEventListItem("en", { ...event, fee: "무료", isFree: true }, extras)?.fee, "");

  useSources(["서울 빛 축제", "축제", "종로구", "밤에 걷는 빛 축제", "성인 1만 원"]);
  const item = localizeEventListItem("en", event, extras);
  assert.equal(item?.district, "종로구");
  assert.equal(item?.districtLabel, "[en] 종로구");
  assert.equal(item?.title, "[en] 서울 빛 축제");
  assert.equal(item?.href, "/en/events/e1/");
  assert.equal(item?.isIndoor, true);
  assert.equal(item?.fee, "[en] 성인 1만 원");
  assert.equal(item?.periodText.replace(/\s+/g, " "), "Dec 11, 2026 – Jan 31, 2027");
});

test("foreign benefit lists keep translated benefits in order with Korean filter values and translated labels", () => {
  const base = {
    field: "주거",
    district: "종로구",
    provider: "종로구청",
    receptionAgency: "정보 없음",
    deadlineText: "",
    isAlwaysOpen: true,
    deadlineSortKey: "9999-12-31",
    summary: "월세를 지원합니다.",
    supportSummary: "",
  };
  const benefits = [
    { ...base, id: "b1", title: "청년 월세 지원" },
    { ...base, id: "b2", title: "번역 안 된 혜택" },
    { ...base, id: "b3", title: "신혼부부 전세 지원", field: "복지", receptionAgency: "주민센터", isAlwaysOpen: false, deadlineText: "12월 31일까지" },
    // 상시 신청 카드는 마감 글 대신 "상시신청" 글자를 보여 주므로 마감 글 번역이 없어도 남는다.
    { ...base, id: "b4", title: "청년 월세 지원", deadlineText: "상시신청(예산 소진 시까지)" },
  ];
  process.env.I18N_DATA_DIR = writeTranslationFixture(
    { en: ["card."] },
    // 숨기는 접수 기관 값("정보 없음")은 번역이 없어도 된다.
    { en: ["청년 월세 지원", "신혼부부 전세 지원", "주거", "복지", "종로구", "종로구청", "주민센터", "12월 31일까지", "월세를 지원합니다."] },
  );
  const cards = localizeBenefitList(getLocaleView("en"), benefits);

  assert.deepEqual(cards.map((card) => card.id), ["b1", "b3", "b4"]);
  assert.equal(cards[2].deadlineLabel, "[en] 상시신청");
  assert.equal(cards[0].field, "주거");
  assert.equal(cards[0].fieldLabel, "[en] 주거");
  assert.equal(cards[0].receptionAgency, "", "a placeholder reception agency stays hidden");
  assert.equal(cards[0].deadlineLabel, "[en] 상시신청");
  assert.equal(cards[1].receptionAgency, "[en] 주민센터");
  assert.equal(cards[1].deadlineLabel, "[en] 12월 31일까지");
  assert.equal(cards[1].highlight, "[en] 월세를 지원합니다.");
  assert.deepEqual(benefitFilterLabels(cards), { 주거: "[en] 주거", 종로구: "[en] 종로구", 복지: "[en] 복지" });
});

test("pickMessages hands a browser component only the keys it uses, in the page language", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture({ ja: ["events."] });
  assert.deepEqual(pickMessages(getLocaleView("ja").t, ["events.count", "events.close"]), {
    "events.count": "[ja] {count}건",
    "events.close": "[ja] 닫기",
  });
  assert.deepEqual(pickMessages(getLocaleView("ko").t, ["events.count"]), { "events.count": "{count}건" });
});

test("a foreign page shows only the season hub cards whose name, period notice, and status are translated", () => {
  const lantern = getSeasonHubBySlug("seoul-lantern-festival")!;
  const yeouido = getSeasonHubBySlug("yeouido-spring-flower-festival")!;
  const seokchon = getSeasonHubBySlug("seokchon-cherry-blossom-festival")!;
  const hubs = [lantern, yeouido, seokchon];
  const statuses = Object.values(SEASON_HUB_STATUS_LABELS);
  assert.ok(yeouido.period.confirmed === false && "memo" in yeouido.period);
  assert.ok(seokchon.period.startDate === undefined && "text" in seokchon.period);

  useSources([...statuses, lantern.name, yeouido.name, seokchon.name]);
  assert.deepEqual(localizeSeasonHubCards("ko", hubs), hubs, "Korean shows every card");
  // 여의도는 기간 메모, 석촌호수는 기간 대신 보이는 안내 문구가 없어 숨는다.
  assert.deepEqual(localizeSeasonHubCards("en", hubs), [lantern]);

  useSources([...statuses, lantern.name, yeouido.name, seokchon.name, yeouido.period.memo, seokchon.period.text]);
  assert.deepEqual(localizeSeasonHubCards("en", hubs), hubs);

  useSources([lantern.name, yeouido.name, seokchon.name, yeouido.period.memo, seokchon.period.text]);
  assert.deepEqual(localizeSeasonHubCards("en", hubs), [], "the status chip is on every card");
});
