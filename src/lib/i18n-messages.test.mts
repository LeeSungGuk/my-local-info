import assert from "node:assert/strict";
import test from "node:test";
import { fillMessage, formatMessage, MESSAGES, messagePlaceholders } from "./i18n-messages.ts";
import { BLOG_LIST_PAGES } from "./list-pagination.ts";
import { BLOG_MESSAGES } from "./messages/blog.ts";
import { CONTACT_MESSAGES } from "./messages/contact.ts";
import { DISCLOSURE_MESSAGES } from "./messages/disclosure.ts";
import { DISTRICTS_MESSAGES } from "./messages/districts.ts";
import { FOOD_MESSAGES } from "./messages/food.ts";
import { HOME_COVER_KEYS, HOME_EVENTS_KEYS, HOME_MAP_KEYS, HOME_MESSAGES } from "./messages/home.ts";
import { NOTICE_MESSAGES } from "./messages/notice.ts";
import { PRIVACY_MESSAGES } from "./messages/privacy.ts";
import { SEARCH_BOX_KEYS, SEARCH_MESSAGES, SEARCH_RESULTS_KEYS } from "./messages/search.ts";
import { SEASON_MESSAGES } from "./messages/seasons.ts";
import { SITUATION_MESSAGES } from "./messages/situations.ts";
import { DISTRICT_MAP_METRICS } from "./district-map.ts";

const PAGE_MESSAGE_FILES = {
  "blog.": BLOG_MESSAGES,
  "contact.": CONTACT_MESSAGES,
  "disclosure.": DISCLOSURE_MESSAGES,
  "district": DISTRICTS_MESSAGES,
  "food.": FOOD_MESSAGES,
  "home.": HOME_MESSAGES,
  "notice.": NOTICE_MESSAGES,
  "privacy.": PRIVACY_MESSAGES,
  "search.": SEARCH_MESSAGES,
  "season.": SEASON_MESSAGES,
  "situation.": SITUATION_MESSAGES,
};

test("every page message file keeps its own prefix and no key is overwritten when merged", () => {
  const pageKeys = Object.entries(PAGE_MESSAGE_FILES).flatMap(([prefix, messages]) => {
    for (const key of Object.keys(messages)) assert.ok(key.startsWith(prefix), `${key}는 ${prefix}로 시작해야 합니다.`);
    return Object.keys(messages);
  });
  const allKeys = Object.keys(MESSAGES);

  assert.equal(new Set(pageKeys).size, pageKeys.length);
  for (const [, messages] of Object.entries(PAGE_MESSAGE_FILES)) {
    for (const [key, text] of Object.entries(messages)) assert.equal(MESSAGES[key as keyof typeof MESSAGES], text);
  }
  assert.ok(pageKeys.every((key) => allKeys.includes(key)));
});

test("the Korean blog list title and description stay the same as the list page metadata", () => {
  assert.equal(MESSAGES["blog.metaTitle"], BLOG_LIST_PAGES.title);
  assert.equal(MESSAGES["blog.metaDescription"], BLOG_LIST_PAGES.description);
});

test("the Korean home map metric names stay the same as the map's metric labels", () => {
  assert.equal(HOME_MESSAGES["home.mapMetricBenefits"], DISTRICT_MAP_METRICS.benefits.label);
  assert.equal(HOME_MESSAGES["home.mapMetricEvents"], DISTRICT_MAP_METRICS.events.label);
  assert.equal(HOME_MESSAGES["home.mapMetricFree"], DISTRICT_MAP_METRICS.free.label);
});

test("browser screens on the home and search pages get only keys that exist", () => {
  const keys = [...HOME_MAP_KEYS, ...HOME_EVENTS_KEYS, ...SEARCH_BOX_KEYS, ...SEARCH_RESULTS_KEYS];
  for (const key of keys) assert.ok(key in MESSAGES, key);
  for (const { title, note } of Object.values(HOME_COVER_KEYS)) {
    assert.ok(title in HOME_MESSAGES, title);
    assert.ok(note in HOME_MESSAGES, note);
  }
});

test("messages are non-empty and use only simple placeholder names", () => {
  for (const [key, text] of Object.entries(MESSAGES)) {
    assert.notEqual(text.trim(), "", key);
    assert.equal(text, text.trim(), key);
    assert.doesNotMatch(text.replace(/\{\w+\}/g, ""), /[{}]/, `${key}에 닫히지 않은 자리 표시가 있습니다.`);
  }
});

test("messagePlaceholders lists placeholder names in order", () => {
  assert.deepEqual(messagePlaceholders(MESSAGES["notice.contactGuide"]), ["contactPage", "issues"]);
  assert.deepEqual(messagePlaceholders("자리 표시 없음"), []);
});

test("fillMessage puts values, including screen elements, between the text pieces", () => {
  const link = { type: "a" };

  assert.deepEqual(fillMessage("공식 이메일: {email}", { email: link }), ["공식 이메일: ", link]);
  assert.deepEqual(fillMessage("{start} ~ {end} 적용", { start: "1", end: "2" }), ["1", " ~ ", "2", " 적용"]);
  assert.deepEqual(fillMessage("그대로", {}), ["그대로"]);
});

test("fillMessage stops on a placeholder without a value", () => {
  assert.throws(() => fillMessage("시행일 {date}", { day: "1" }), /자리 표시 \{date\}에 넣을 값이 없습니다/);
});

test("formatMessage joins the filled text", () => {
  assert.equal(formatMessage(MESSAGES["district.cardLink"], { district: "종로구" }), "종로구 보기");
  assert.equal(formatMessage(MESSAGES["districts.hubCounts"], { events: "3", benefits: "12" }), "행사 3건 · 혜택 12건");
});
