import assert from "node:assert/strict";
import test from "node:test";
import { correctionProblems, correctionsFor, readCorrections } from "./i18n-corrections.ts";

test("the corrections file has no format problems", () => {
  assert.deepEqual(correctionProblems(readCorrections()), []);
});

test("correctionProblems reports broken marks", () => {
  const item = { locale: "zh-hans", key: "5fd5de6b0569cb6e", wrong: "季风音乐会", reason: "계절풍이 아닙니다.", addedOn: "2026-12-18" };

  assert.deepEqual(correctionProblems([item, item, { locale: "fr", key: "abc", wrong: " ", reason: "", addedOn: "어제" }]), [
    "2번(zh-hans 5fd5de6b0569cb6e): 같은 표시가 두 번 있습니다.",
    "3번(fr abc): 사이트 외국어가 아닙니다.",
    "3번(fr abc): 키가 원문 해시 16자가 아닙니다.",
    "3번(fr abc): 틀린 조각이 없습니다.",
    "3번(fr abc): 이유가 없습니다.",
    "3번(fr abc): 적은 날짜가 없습니다.",
  ]);
  assert.deepEqual(correctionsFor([item], "zh-hans", item.key), [item]);
  assert.deepEqual(correctionsFor([item], "zh-hant", item.key), []);
});

test("a missing corrections file means no marks", () => {
  assert.deepEqual(readCorrections("/nonexistent/corrections.json"), []);
});
