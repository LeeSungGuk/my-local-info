import assert from "node:assert/strict";
import test from "node:test";
import type { Glossary } from "./i18n-glossary.ts";
import { sourceKey, type TranslationFile } from "./i18n-store.ts";
import {
  buildTranslationUnits,
  FatalTranslatorError,
  glossaryHintsFor,
  makeBatches,
  pendingUnits,
  pruneTranslationFile,
  RateLimitError,
  SpendingCapError,
  translateLocale,
  type RunBudget,
  type Translator,
  type TranslatorRequest,
} from "./i18n-translate.ts";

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
  assert.deepEqual(pendingUnits(units("홈", "새 글"), file).map((unit) => unit.source), ["새 글"]);
});
