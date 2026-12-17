import assert from "node:assert/strict";
import test from "node:test";
import { getBenefitHighlight } from "./benefit-utils.ts";
import { getForeignPages } from "./i18n-pages.ts";
import { writeTranslationFixture } from "./i18n-test-data.ts";
import {
  getLocaleView,
  localizeBenefitCard,
  localizeFields,
  localizeItems,
  POST_CARD_FIELDS,
  POST_COVER_CARD_FIELDS,
} from "./i18n-view.ts";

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

test("foreign links go to the foreign page when it exists and to the Korean page otherwise", () => {
  process.env.I18N_DATA_DIR = writeTranslationFixture({ en: ["site.", "chrome.", "nav.", "footer.", "language.", "about."] });
  const view = getLocaleView("en", getForeignPages());

  assert.equal(view.href("/about"), "/en/about/");
  assert.equal(view.href("/districts/jongno"), "/districts/jongno");
  assert.equal(view.langTag, "en");
});
