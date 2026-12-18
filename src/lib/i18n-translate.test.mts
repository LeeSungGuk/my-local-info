import assert from "node:assert/strict";
import test from "node:test";
import { requiredGlossaryMarks, type Glossary } from "./i18n-glossary.ts";
import { sourceKey, type TranslationFile } from "./i18n-store.ts";
import {
  buildTranslationUnits,
  FatalTranslatorError,
  glossaryHintsFor,
  makeBatches,
  pendingReason,
  pendingUnits,
  pruneTranslationFile,
  RateLimitError,
  SpendingCapError,
  translateLocale,
  type RunBudget,
  type Translator,
  type TranslatorRequest,
} from "./i18n-translate.ts";
import { CHECK_VERSION } from "./i18n-validate.ts";

const GLOSSARY: Glossary = {
  sources: {},
  terms: [
    { ko: "종로구", category: "district", names: { en: "Jongno-gu", "zh-hans": "钟路区" }, sources: [] },
    { ko: "신인류", category: "artist", names: { en: "SHIN IN RYU", "zh-hant": "SHIN IN RYU" }, sources: [] },
    { ko: "국립극장 하늘극장", category: "venue", aliases: ["하늘극장"], names: { en: "Haneul Round Theater" }, sources: [] },
  ],
};

// 한글 덩어리를 괄호로 감싸는 가짜 번역. 숫자·주소·자리 표시·Markdown·문장 수가 그대로라 검사를 통과한다.
const wrapKorean = (source: string) => source.replace(/[가-힣]+(?:\s+[가-힣]+)*/g, (run) => `(${run})`);

function fakeTranslator(
  translate: (source: string, request: TranslatorRequest, call: number) => string = wrapKorean,
  usage = { inputTokens: 1000, outputTokens: 1000 },
) {
  const calls: TranslatorRequest[] = [];
  const translator: Translator = async (request) => {
    calls.push(request);
    return {
      items: request.items.map((item) => ({ id: item.id, text: translate(item.source, request, calls.length) })),
      usage,
    };
  };
  return { translator, calls };
}

function units(...sources: string[]) {
  return buildTranslationUnits([{ group: "test", sources }]);
}

function emptyFile(): TranslationFile {
  return { entries: {}, failed: {} };
}

const base = { glossary: GLOSSARY, today: "2026-12-18", sleep: async () => {} };

test("buildTranslationUnits keeps each source once in its first group", () => {
  const list = buildTranslationUnits([
    { group: "messages", sources: ["홈", "행사"] },
    { group: "blog-body", markdown: true, sources: ["행사", "# 글"] },
  ]);

  assert.deepEqual(
    list.map((unit) => [unit.source, unit.group, unit.markdown]),
    [
      ["홈", "messages", false],
      ["행사", "messages", false],
      ["# 글", "blog-body", true],
    ],
  );
  assert.equal(list[0].key, sourceKey("홈"));
});

test("makeBatches sends Markdown documents and long sources alone and splits the rest by count and length", () => {
  const list = buildTranslationUnits([
    { group: "a", sources: ["하나", "둘", "셋", "가".repeat(30), "넷"] },
    { group: "b", markdown: true, sources: ["# 문서"] },
    { group: "c", sources: ["다섯"] },
  ]);

  assert.deepEqual(
    makeBatches(list, { maxItems: 2, maxChars: 20 }).map((batch) => batch.map((unit) => unit.source.slice(0, 3))),
    [["하나", "둘"], ["셋"], ["가가가"], ["넷"], ["# 문"], ["다섯"]],
  );
});

test("glossary hints include only terms in the sources, and Traditional Chinese falls back to the Simplified official name", () => {
  const sources = ["종로구에서 열리는 신인류 공연", "하늘극장 안내"];

  assert.deepEqual(glossaryHintsFor(GLOSSARY, "en", sources), [
    { ko: "종로구", name: "Jongno-gu" },
    { ko: "신인류", name: "SHIN IN RYU" },
    { ko: "하늘극장", name: "Haneul Round Theater" },
  ]);
  assert.deepEqual(glossaryHintsFor(GLOSSARY, "zh-hant", sources), [
    { ko: "종로구", name: "钟路区", fromSimplified: true },
    { ko: "신인류", name: "SHIN IN RYU" },
  ]);
});

test("translateLocale skips cached sources, saves after each batch, and adds up usage", async () => {
  const file = emptyFile();
  file.entries[sourceKey("홈")] = { source: "홈", text: "Home" };
  const saves: number[] = [];
  const { translator, calls } = fakeTranslator();

  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("홈", "행사 3건", "블로그"),
    file,
    translator,
    batchLimits: { maxItems: 1, maxChars: 100 },
    save: (saved) => saves.push(Object.keys(saved.entries).length),
  });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].items, [{ id: "0", source: "행사 3건" }]);
  assert.equal(file.entries[sourceKey("행사 3건")].text, "(행사) 3(건)");
  assert.deepEqual(saves, [2, 3]);
  assert.deepEqual(
    { translated: result.translated, failed: result.failed, pending: result.pending, stop: result.stopReason, requests: result.requests },
    { translated: 2, failed: 0, pending: 0, stop: "done", requests: 2 },
  );
  assert.equal(result.usage.outputTokens, 2000);
  assert.equal(result.costUsd, (2000 * 1.5 + 2000 * 7.5) / 1e6);
});

test("a translation that fails the check is sent again alone with its problems, and passes the second time", async () => {
  const file = emptyFile();
  const { translator, calls } = fakeTranslator((source, request) =>
    request.problems ? wrapKorean(source) : wrapKorean(source).replace(/\d+/g, "0"),
  );

  const result = await translateLocale({ ...base, localeCode: "en", units: units("입장료 3,000원", "홈"), file, translator });

  assert.equal(calls.length, 2);
  assert.equal(calls[1].items.length, 1);
  assert.match(calls[1].problems?.join() ?? "", /숫자/);
  assert.equal(file.entries[sourceKey("입장료 3,000원")].text, "(입장료) 3,000(원)");
  assert.deepEqual([result.translated, result.retried, result.failed], [2, 1, 0]);
});

test("a source that fails twice is recorded and skipped until --retry-failed", async () => {
  const file = emptyFile();
  const broken = fakeTranslator(() => "Admission");

  const first = await translateLocale({ ...base, localeCode: "en", units: units("입장료 3,000원"), file, translator: broken.translator });

  assert.deepEqual([first.translated, first.retried, first.failed], [0, 1, 1]);
  assert.equal(file.entries[sourceKey("입장료 3,000원")], undefined);
  assert.equal(file.failed?.[sourceKey("입장료 3,000원")]?.failedOn, "2026-12-18");
  assert.match(file.failed?.[sourceKey("입장료 3,000원")]?.problems.join() ?? "", /숫자/);

  const again = fakeTranslator();
  await translateLocale({ ...base, localeCode: "en", units: units("입장료 3,000원"), file, translator: again.translator });
  assert.equal(again.calls.length, 0);

  const retried = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("입장료 3,000원"),
    file,
    translator: again.translator,
    retryFailed: true,
  });
  assert.equal(retried.translated, 1);
  assert.equal(file.failed?.[sourceKey("입장료 3,000원")], undefined);
});

test("the unit cap is shared across languages and stops the run before it is passed", async () => {
  const budget: RunBudget = { costUsd: 0, units: 0 };
  const list = units("하나", "둘", "셋");
  const en = emptyFile();
  const ja = emptyFile();
  const { translator } = fakeTranslator();

  const first = await translateLocale({ ...base, localeCode: "en", units: list, file: en, translator, limits: { maxUnits: 4 }, budget });
  const second = await translateLocale({ ...base, localeCode: "ja", units: list, file: ja, translator, limits: { maxUnits: 4 }, budget });

  assert.deepEqual([first.translated, first.stopReason], [3, "done"]);
  assert.deepEqual([second.translated, second.stopReason, second.pending], [1, "max-units", 2]);
  assert.equal(budget.units, 4);
});

test("the cost cap stops before a request that would pass it", async () => {
  const { translator, calls } = fakeTranslator(wrapKorean, { inputTokens: 100_000, outputTokens: 100_000 });
  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("하나", "둘"),
    file: emptyFile(),
    translator,
    batchLimits: { maxItems: 1, maxChars: 100 },
    limits: { maxCostUsd: 1 },
  });

  assert.equal(calls.length, 1);
  assert.deepEqual([result.translated, result.stopReason], [1, "max-cost"]);
  assert.ok(result.costUsd <= 1);
});

test("a rate limit waits for the server's delay and goes on", async () => {
  const waits: number[] = [];
  let calls = 0;
  const translator: Translator = async (request) => {
    calls += 1;
    if (calls === 1) throw new RateLimitError("Gemini 429", 7_000, false);
    return { items: request.items.map((item) => ({ id: item.id, text: wrapKorean(item.source) })) };
  };

  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("홈"),
    file: emptyFile(),
    translator,
    sleep: async (ms) => {
      waits.push(ms);
    },
  });

  assert.deepEqual(waits, [7_000]);
  assert.deepEqual([result.translated, result.stopReason], [1, "done"]);
});

test("a daily quota stops the run with progress saved, and the next run picks up the rest", async () => {
  const file = emptyFile();
  let calls = 0;
  const limited: Translator = async (request) => {
    calls += 1;
    if (calls === 2) throw new RateLimitError("Gemini 429 RESOURCE_EXHAUSTED", null, true);
    return { items: request.items.map((item) => ({ id: item.id, text: wrapKorean(item.source) })) };
  };
  const list = units("하나", "둘", "셋");
  const saved: string[][] = [];

  const first = await translateLocale({
    ...base,
    localeCode: "en",
    units: list,
    file,
    translator: limited,
    batchLimits: { maxItems: 1, maxChars: 100 },
    save: (next) => saved.push(Object.values(next.entries).map((entry) => entry.source)),
  });

  assert.deepEqual([first.translated, first.pending, first.stopReason], [1, 2, "rate-limit"]);
  assert.deepEqual(saved.at(-1), ["하나"]);
  assert.match(first.errors.join(), /RESOURCE_EXHAUSTED/);

  const { translator, calls: resumed } = fakeTranslator();
  const second = await translateLocale({ ...base, localeCode: "en", units: list, file, translator });
  assert.deepEqual(resumed[0].items.map((item) => item.source), ["둘", "셋"]);
  assert.deepEqual([second.translated, second.pending, second.stopReason], [2, 0, "done"]);
});

test("the monthly spending cap stops the run at once without waiting, with progress saved", async () => {
  const waits: number[] = [];
  let calls = 0;
  const capped: Translator = async (request) => {
    calls += 1;
    if (calls === 2) {
      throw new SpendingCapError("Gemini 429 RESOURCE_EXHAUSTED: Your project is temporarily rate-limited to prevent exceeding its monthly spending cap.");
    }
    return { items: request.items.map((item) => ({ id: item.id, text: wrapKorean(item.source) })) };
  };
  const saved: string[][] = [];
  const budget: RunBudget = { costUsd: 0, units: 0 };

  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("하나", "둘", "셋"),
    file: emptyFile(),
    translator: capped,
    budget,
    batchLimits: { maxItems: 1, maxChars: 100 },
    sleep: async (ms) => {
      waits.push(ms);
    },
    save: (next) => saved.push(Object.values(next.entries).map((entry) => entry.source)),
  });

  assert.deepEqual(waits, []);
  assert.equal(calls, 2);
  assert.deepEqual([result.translated, result.pending, result.requests, result.stopReason], [1, 2, 2, "spending-cap"]);
  assert.match(result.errors.join(), /monthly spending cap/);
  assert.deepEqual(saved.at(-1), ["하나"]);
  // 막힌 요청은 요금이 붙지 않으므로 잡아 둔 비용을 돌려놓는다.
  assert.ok(Math.abs(budget.costUsd - result.costUsd) < 1e-12);
});

test("too many rate limits in a row stop the run instead of waiting forever", async () => {
  const translator: Translator = async () => {
    throw new RateLimitError("Gemini 429", 1_000, false);
  };
  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("홈"),
    file: emptyFile(),
    translator,
    limits: { maxRateLimitWaits: 2 },
  });

  assert.equal(result.stopReason, "rate-limit");
  assert.equal(result.requests, 3);
});

test("transient errors are retried, and fatal errors stop the run at once", async () => {
  let calls = 0;
  const flaky: Translator = async (request) => {
    calls += 1;
    if (calls === 1) throw new Error("Gemini 503 UNAVAILABLE");
    return { items: request.items.map((item) => ({ id: item.id, text: wrapKorean(item.source) })) };
  };
  const recovered = await translateLocale({ ...base, localeCode: "en", units: units("홈"), file: emptyFile(), translator: flaky });
  assert.deepEqual([recovered.translated, recovered.stopReason], [1, "done"]);

  const fatal: Translator = async () => {
    throw new FatalTranslatorError("Gemini 403 PERMISSION_DENIED");
  };
  const stopped = await translateLocale({ ...base, localeCode: "en", units: units("홈"), file: emptyFile(), translator: fatal });
  assert.deepEqual([stopped.stopReason, stopped.requests, stopped.errors], ["error", 1, ["Gemini 403 PERMISSION_DENIED"]]);
});

test("the time limit stops before the next request", async () => {
  let clock = 0;
  const { translator, calls } = fakeTranslator((source) => {
    clock += 60_000;
    return wrapKorean(source);
  });
  const result = await translateLocale({
    ...base,
    localeCode: "en",
    units: units("하나", "둘"),
    file: emptyFile(),
    translator,
    batchLimits: { maxItems: 1, maxChars: 100 },
    limits: { deadline: 60_000 },
    now: () => clock,
  });

  assert.equal(calls.length, 1);
  assert.deepEqual([result.translated, result.stopReason], [1, "deadline"]);
});

test("prune drops translations and failures whose source is gone", () => {
  const file: TranslationFile = {
    entries: {
      [sourceKey("홈")]: { source: "홈", text: "Home" },
      [sourceKey("끝난 행사")]: { source: "끝난 행사", text: "Ended event" },
    },
    failed: { [sourceKey("옛 글")]: { source: "옛 글", problems: [], failedOn: "2026-12-01" } },
  };

  assert.equal(pruneTranslationFile(file, units("홈")), 2);
  assert.deepEqual(Object.keys(file.entries), [sourceKey("홈")]);
  assert.deepEqual(file.failed, {});
  assert.deepEqual(pendingUnits(units("홈", "새 글"), file, { localeCode: "en", glossary: GLOSSARY }).map((unit) => unit.source), ["새 글"]);
});

// ─── 다시 번역 표시 ───

const SITE_TERM = {
  ko: "서울시티",
  category: "site" as const,
  names: { en: "Seoulcity", ja: "ソウルシティ" },
  sources: [],
  retranslate: ["ja"],
};
const MARKED_GLOSSARY: Glossary = { sources: {}, terms: [...GLOSSARY.terms, SITE_TERM] };
const marked = { ...base, glossary: MARKED_GLOSSARY };

test("a cached translation with a term marked for retranslation is translated once and records the term's fingerprint", async () => {
  const file = emptyFile();
  const key = sourceKey("서울시티 홈");
  file.entries[key] = { source: "서울시티 홈", text: "ソウルシティ (서울시티) ホーム" };
  const english: TranslationFile = { entries: { [key]: { source: "서울시티 홈", text: "Seoulcity Home" } }, failed: {} };
  const list = units("서울시티 홈");

  assert.equal(pendingReason(list[0], file, { localeCode: "ja", glossary: MARKED_GLOSSARY }), "glossary");
  // retranslate에 없는 언어는 예전 번역을 그대로 쓴다.
  assert.equal(pendingReason(list[0], english, { localeCode: "en", glossary: MARKED_GLOSSARY }), undefined);

  const { translator, calls } = fakeTranslator(() => "ソウルシティ ホーム");
  const first = await translateLocale({ ...marked, localeCode: "ja", units: list, file, translator });
  assert.deepEqual([first.translated, calls.length], [1, 1]);
  assert.deepEqual(calls[0].glossary, [{ ko: "서울시티", name: "ソウルシティ" }]);
  assert.equal(file.entries[key].text, "ソウルシティ ホーム");
  assert.deepEqual(file.entries[key].glossary, requiredGlossaryMarks(MARKED_GLOSSARY, "ja", "서울시티 홈"));

  // 표시가 풀려 다음 실행은 사지 않는다.
  const again = await translateLocale({ ...marked, localeCode: "ja", units: list, file, translator });
  assert.deepEqual([again.translated, calls.length], [0, 1]);

  // 표기를 바꾸면 지문이 바뀌어 다시 번역한다.
  const renamed: Glossary = { sources: {}, terms: [{ ...SITE_TERM, names: { ...SITE_TERM.names, ja: "ソウル・シティ" } }] };
  assert.equal(pendingReason(list[0], file, { localeCode: "ja", glossary: renamed }), "glossary");
});

test("a translation marked wrong is translated again, told why, and the mark clears once the wrong text is gone", async () => {
  const source = "모래상점";
  const key = sourceKey(source);
  const file: TranslationFile = { entries: { [key]: { source, text: "沙漏商店 (모래상점)" } }, failed: {} };
  const corrections = [{ locale: "zh-hans", key, wrong: "沙漏商店", reason: "모래시계 가게가 아닙니다.", addedOn: "2026-12-18" }];
  const list = units(source);

  assert.equal(pendingReason(list[0], file, { localeCode: "zh-hans", glossary: GLOSSARY, corrections }), "correction");
  assert.equal(pendingReason(list[0], file, { localeCode: "ja", glossary: GLOSSARY, corrections }), undefined);

  // 첫 번역이 또 틀리면 이유를 알려 주며 한 번 더 번역한다.
  const { translator, calls } = fakeTranslator((_source, request) => (request.problems ? "沙子商店 (모래상점)" : "沙漏商店 (모래상점)"));
  const result = await translateLocale({ ...base, localeCode: "zh-hans", units: list, file, translator, corrections });
  assert.deepEqual([result.translated, result.retried, calls.length], [1, 1, 2]);
  assert.match(calls[1].problems?.join() ?? "", /沙漏商店.*모래시계 가게가 아닙니다/);
  assert.equal(file.entries[key].text, "沙子商店 (모래상점)");
  assert.equal(pendingReason(list[0], file, { localeCode: "zh-hans", glossary: GLOSSARY, corrections }), undefined);
});

test("a retranslation that fails twice keeps the old translation and is not bought again", async () => {
  const source = "모래상점";
  const key = sourceKey(source);
  const file: TranslationFile = { entries: { [key]: { source, text: "沙漏商店 (모래상점)" } }, failed: {} };
  const corrections = [{ locale: "zh-hans", key, wrong: "沙漏商店", reason: "모래시계 가게가 아닙니다.", addedOn: "2026-12-18" }];
  const { translator, calls } = fakeTranslator(() => "沙漏商店 (모래상점)");

  const first = await translateLocale({ ...base, localeCode: "zh-hans", units: units(source), file, translator, corrections });
  assert.deepEqual([first.translated, first.failed, calls.length], [0, 1, 2]);
  assert.equal(file.entries[key].text, "沙漏商店 (모래상점)");
  assert.equal(file.failed?.[key]?.check, CHECK_VERSION);

  await translateLocale({ ...base, localeCode: "zh-hans", units: units(source), file, translator, corrections });
  assert.equal(calls.length, 2);
});

test("a correction added after a failed retranslation is tried once, and a changed correction once more", async () => {
  const source = "모래상점";
  const key = sourceKey(source);
  // 다른 까닭으로 다시 번역하다 실패해, 예전 번역이 남고 지금 검사 판의 실패 기록이 있다.
  const file: TranslationFile = {
    entries: { [key]: { source, text: "沙漏商店 (모래상점)" } },
    failed: { [key]: { source, problems: ["숫자가 빠졌거나 바뀌었습니다: 3"], failedOn: "2026-12-17", check: CHECK_VERSION } },
  };
  const [unit] = units(source);
  const context = { localeCode: "zh-hans", glossary: GLOSSARY };
  const correction = { locale: "zh-hans", key, wrong: "沙漏商店", reason: "모래시계 가게가 아닙니다.", addedOn: "2026-12-18" };
  assert.equal(pendingReason(unit, file, context), undefined);
  assert.equal(pendingReason(unit, file, { ...context, corrections: [correction] }), "correction");
  // 번역에 없는 조각의 표시는 다시 번역할 까닭이 아니다.
  assert.equal(pendingReason(unit, file, { ...context, corrections: [{ ...correction, wrong: "沙子" }] }), undefined);

  // 또 실패하면 그 표시를 실패 기록에 남겨 같은 표시로 다시 사지 않는다.
  const { translator, calls } = fakeTranslator(() => "沙漏商店 (모래상점)");
  await translateLocale({ ...base, localeCode: "zh-hans", units: [unit], file, translator, corrections: [correction] });
  assert.equal(calls.length, 2);
  assert.equal(file.failed?.[key]?.corrections?.length, 1);
  assert.equal(pendingReason(unit, file, { ...context, corrections: [correction] }), undefined);

  // 이유를 고치면 새 표시로 보고 한 번 더 번역한다.
  const clearer = { ...correction, reason: "'모래상점'은 모래 가게입니다." };
  assert.equal(pendingReason(unit, file, { ...context, corrections: [clearer] }), "correction");
});

test("a failure from a check fixed later is retried once in the languages the fix affects", async () => {
  const source = "첫째 문장입니다. 둘째 문장입니다. 셋째 문장입니다.";
  const key = sourceKey(source);
  const failedBefore = (): TranslationFile => ({
    entries: {},
    failed: { [key]: { source, problems: ["문장 수가 원문과 다릅니다(3 → 1)."], failedOn: "2026-12-18" } },
  });
  const list = units(source);

  assert.equal(pendingReason(list[0], failedBefore(), { localeCode: "ja", glossary: GLOSSARY }), "check");
  assert.equal(pendingReason(list[0], failedBefore(), { localeCode: "en", glossary: GLOSSARY }), undefined);

  const file = failedBefore();
  const { translator } = fakeTranslator(() => "一文目です。二文目です。三文目です。");
  const result = await translateLocale({ ...base, localeCode: "ja", units: list, file, translator });
  assert.equal(result.translated, 1);
  assert.equal(file.failed?.[key], undefined);

  // 고친 검사로도 또 실패하면 새 판으로 적어 다시 사지 않는다.
  const stillBroken = failedBefore();
  const broken = fakeTranslator(() => "一文目です。");
  await translateLocale({ ...base, localeCode: "ja", units: list, file: stillBroken, translator: broken.translator });
  assert.equal(stillBroken.failed?.[key]?.check, CHECK_VERSION);
  assert.equal(pendingReason(list[0], stillBroken, { localeCode: "ja", glossary: GLOSSARY }), undefined);
});

test("an old failure whose source has a term marked for retranslation is tried once with the glossary name", () => {
  const source = "서울시티 소개 3건";
  const key = sourceKey(source);
  const file: TranslationFile = {
    entries: {},
    failed: { [key]: { source, problems: ["숫자가 빠졌거나 바뀌었습니다: 3"], failedOn: "2026-12-18" } },
  };
  const [unit] = units(source);

  assert.equal(pendingReason(unit, file, { localeCode: "ja", glossary: MARKED_GLOSSARY }), "glossary");
  file.failed![key] = { ...file.failed![key], check: CHECK_VERSION, glossary: requiredGlossaryMarks(MARKED_GLOSSARY, "ja", source) };
  assert.equal(pendingReason(unit, file, { localeCode: "ja", glossary: MARKED_GLOSSARY }), undefined);
  assert.equal(pendingReason(unit, file, { localeCode: "ja", glossary: MARKED_GLOSSARY, retryFailed: true }), "retry-failed");
});
