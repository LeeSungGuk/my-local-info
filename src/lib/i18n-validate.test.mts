import assert from "node:assert/strict";
import test from "node:test";
import { countSentences, extractUrls, translationProblems } from "./i18n-validate.ts";

const en = { localeCode: "en" };

function problems(source: string, text: string, options: { localeCode: string; markdown?: boolean } = en) {
  return translationProblems(source, text, options);
}

test("natural translations pass, including dates, times, money units, and phone numbers", () => {
  assert.deepEqual(problems("홈", "Home"), []);
  assert.deepEqual(problems("2026년 12월 25일 14:00", "December 25, 2026, 14:00"), []);
  assert.deepEqual(problems("12월 11일(금)부터 2027년 1월 31일(일)까지", "From Fri, Dec 11 to Sun, Jan 31, 2027"), []);
  assert.deepEqual(problems("오후 7시 30분", "7:30 p.m."), []);
  assert.deepEqual(problems("입장료 1만 5천 원", "Admission KRW 15,000"), []);
  assert.deepEqual(problems("입장료 1만 5천 원", "入場料1万5千ウォン", { localeCode: "ja" }), []);
  assert.deepEqual(problems("최대 5천만원 지원", "Up to 50 million won"), []);
  assert.deepEqual(problems("최대 5천만원 지원", "最高5千万韩元", { localeCode: "zh-hans" }), []);
  assert.deepEqual(problems("문의 02-2133-1234", "Inquiries: 02-2133-1234"), []);
  assert.deepEqual(problems("매일 18:00~23:00", "毎日１８:００〜２３:００", { localeCode: "ja" }), []);
});

test("dotted dates and 24-hour times may use the target language's natural format", () => {
  assert.deepEqual(problems("12.5.(금) 19:30", "Fri, Dec. 5, 19:30"), []);
  assert.deepEqual(problems("12.5.(금) 19:30", "12月5日（金）19:30", { localeCode: "ja" }), []);
  assert.deepEqual(problems("2026.12.05 ~ 2026.12.31", "December 5, 2026 – December 31, 2026"), []);
  assert.deepEqual(problems("2026.12.05 ~ 2026.12.31", "2026年12月5日～2026年12月31日", { localeCode: "ja" }), []);
  assert.deepEqual(problems("2026.12.05 ~ 2026.12.31", "2026.12.05 – 2026.12.31"), []);
  assert.deepEqual(problems("매일 18:00 시작", "Starts daily at 6 p.m."), []);
  assert.deepEqual(problems("매일 18:30 시작", "Starts daily at 6:30 p.m."), []);
  assert.deepEqual(problems("00:25 출발", "Departs at 12:25 a.m."), []);
  assert.deepEqual(problems("00:00 마감", "Closes at 12 a.m."), []);
  assert.deepEqual(problems("12:00 시작", "Starts at 12 p.m."), []);
  assert.deepEqual(problems("평점 4.5점", "Rated 4.5"), []);
  assert.match(problems("12.5.(금) 19:30", "Fri, Dec. 6, 19:30").join(), /숫자.*5/);
  assert.match(problems("매일 18:30 시작", "Starts daily at 6 p.m.").join(), /숫자.*30/);
});

test("a number with a unit counts only at its full value, and month names count only for months", () => {
  assert.match(problems("최대 5천만원 지원", "Up to 5 million won").join(), /숫자.*5천만/);
  assert.match(problems("입장료 3만 원", "Admission KRW 3").join(), /숫자.*3만/);
  assert.match(problems("참가자 5명, 12월 3일", "Participants on December 3").join(), /숫자.*5/);
  assert.deepEqual(problems("참가자 5명, 12월 3일", "5 participants on December 3"), []);
});

test("an empty translation fails", () => {
  assert.deepEqual(problems("홈", "  "), ["번역문이 비어 있습니다."]);
});

test("placeholders must stay the same", () => {
  assert.deepEqual(problems("공식 이메일: {email}", "Official email: {email}"), []);
  assert.match(problems("공식 이메일: {email}", "Official email: {mail}").join(), /자리 표시/);
  assert.match(problems("{start} ~ {end} 적용", "Applies from {start}").join(), /자리 표시/);
});

test("URLs must survive unchanged", () => {
  assert.deepEqual(extractUrls("보기: https://example.com/a?b=1."), ["https://example.com/a?b=1"]);
  assert.deepEqual(problems("자세한 내용은 https://example.com/a?b=1 에서 확인하세요.", "See https://example.com/a?b=1 for details."), []);
  assert.match(problems("자세한 내용은 https://example.com/a?b=1 에서 확인하세요.", "See https://example.com/a for details.").join(), /주소/);
});

test("numbers must survive, and digits inside URLs do not count", () => {
  assert.match(problems("입장료 3,000원", "Admission KRW 2,000").join(), /숫자.*3,000/);
  assert.match(problems("정원 25명", "Capacity: twenty-five people").join(), /숫자/);
  assert.deepEqual(problems("https://a.com/2024 안내", "Guide at https://a.com/2024"), []);
});

test("Korean is allowed only inside parentheses", () => {
  assert.deepEqual(problems("서울로 7017", "Seoullo 7017 (서울로 7017)"), []);
  assert.deepEqual(problems("서울로 7017", "Seoullo 7017（서울로 7017）", { localeCode: "ja" }), []);
  assert.match(problems("경복궁에서 열립니다.", "It is held at 경복궁 Palace.").join(), /괄호 밖에 한글/);
});

test("leaked reasoning or notes fail", () => {
  for (const text of [
    "Here is the translation: Seoul events",
    "<think>translate</think>Seoul events",
    "I will translate this carefully. Seoul events",
    "以下は翻訳です。ソウルのイベント",
    "以下是翻译：首尔活动",
  ]) {
    assert.match(problems("서울 행사 안내", text, { localeCode: "en" }).join(), /생각 글/, text);
  }
  for (const text of [
    "Okay, here is the result. Seoul events",
    "The user wants a translation. Seoul events",
    "翻訳結果：ソウルのイベント",
    "译文：首尔活动",
  ]) {
    assert.match(problems("서울 행사 안내", text, { localeCode: "en" }).join(), /생각 글/, text);
  }
  assert.match(problems("홈", `Home. ${"This text keeps going on and on. ".repeat(4)}`).join(), /지나치게 깁니다/);
});

test("ordinary sentences that look like notes pass", () => {
  assert.deepEqual(problems("이용자의 동의를 받습니다.", "We obtain the user's consent."), []);
  assert.deepEqual(problems("신청 방법은 다음과 같습니다.", "Here is how to apply."), []);
  assert.deepEqual(problems("함께 알아볼까요?", "Let's take a look together."), []);
  assert.deepEqual(problems("통번역 서비스 안내", "以下は通訳・翻訳サービスのご案内", { localeCode: "ja" }), []);
  assert.deepEqual(problems("통번역 지원", "翻译服务：免费", { localeCode: "zh-hans" }), []);
});

test("sentence counts ignore abbreviations, decimals, and ellipses", () => {
  assert.equal(countSentences("He arrived at 10 a.m. and left. Then e.g. this! 3.5 km?"), 3);
  assert.equal(countSentences("첫 문장입니다. 둘째 문장... 셋째"), 3);
  assert.equal(countSentences("## 제목\n\n- 항목 하나\n- 항목 둘."), 3);
});

test("a dropped sentence fails", () => {
  const source = "첫째 문장입니다. 둘째 문장입니다. 셋째 문장입니다. 넷째 문장입니다.";
  assert.deepEqual(problems(source, "First. Second. Third. Fourth."), []);
  assert.match(problems(source, "First sentence.").join(), /문장 수/);
});

test("Markdown documents keep headings, list items, tables, links, and images", () => {
  const source = "## 제목\n\n- 하나\n- 둘\n\n| 구분 | 값 |\n| --- | --- |\n| 가 | 1 |\n\n[링크](https://a.com) ![그림](/a.png)";
  const good = "## Title\n\n- One\n- Two\n\n| Type | Value |\n| --- | --- |\n| A | 1 |\n\n[Link](https://a.com) ![Image](/a.png)";
  assert.deepEqual(problems(source, good, { localeCode: "en", markdown: true }), []);

  const merged = "## Title\n\n- One and two\n\n| Type | Value |\n| --- | --- |\n| A | 1 |\n\n[Link](https://a.com) ![Image](/a.png)";
  assert.match(problems(source, merged, { localeCode: "en", markdown: true }).join(), /목록 항목.*2 → 1/);

  const flat = "Title\n\n- One\n- Two\n\n| Type | Value |\n| --- | --- |\n| A | 1 |\n\n[Link](https://a.com) ![Image](/a.png)";
  assert.match(problems(source, flat, { localeCode: "en", markdown: true }).join(), /제목/);
});
