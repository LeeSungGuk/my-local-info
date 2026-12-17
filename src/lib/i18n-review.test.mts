import assert from "node:assert/strict";
import test from "node:test";
import type { Glossary } from "./i18n-glossary.ts";
import { buildReviewReport, findGlossaryMisses, pickReviewSamples, type ReviewReportInput } from "./i18n-review.ts";
import type { TranslationFile } from "./i18n-store.ts";
import { buildTranslationUnits, type RunResult } from "./i18n-translate.ts";

const glossary: Glossary = {
  sources: {},
  terms: [{ ko: "경복궁", category: "palace", names: { en: "Gyeongbokgung Palace", ja: "景福宮" }, sources: [] } as Glossary["terms"][number]],
};

const units = buildTranslationUnits([
  { group: "messages", sources: ["홈", "검색"] },
  { group: "privacy", sources: ["개인정보 보호"] },
  { group: "events", sources: ["경복궁 야간 관람", "서울 행사 1", "서울 행사 2", "서울 행사 3"] },
  { group: "blog-body", markdown: true, sources: ["## 제목\n\n본문 ```코드```"] },
]);

function fileWith(texts: Record<string, string>, failed: TranslationFile["failed"] = {}): TranslationFile {
  const entries: TranslationFile["entries"] = {};
  for (const unit of units) if (texts[unit.source] !== undefined) entries[unit.key] = { source: unit.source, text: texts[unit.source] };
  return { entries, failed };
}

const english: Record<string, string> = {
  홈: "Home",
  검색: "Search",
  "개인정보 보호": "Privacy",
  "경복궁 야간 관람": "Night tour of Gyeongbok Palace",
  "서울 행사 1": "Seoul event 1",
  "서울 행사 2": "Seoul event 2",
  "## 제목\n\n본문 ```코드```": "## Title\n\nBody ```code```",
};
const japanese: Record<string, string> = {
  홈: "ホーム",
  검색: "検索",
  "개인정보 보호": "個人情報保護",
  "경복궁 야간 관람": "景福宮の夜間観覧",
  "서울 행사 1": "ソウルのイベント1",
  "## 제목\n\n본문 ```코드```": "## タイトル\n\n本文 ```コード```",
};
const failedKey = units.find((unit) => unit.source === "서울 행사 3")!.key;

const input: ReviewReportInput = {
  title: "번역 검토",
  units,
  locales: ["en", "ja"],
  files: {
    en: fileWith(english, { [failedKey]: { source: "서울 행사 3", problems: ["숫자가 빠졌거나 바뀌었습니다: 3"], failedOn: "2026-12-18" } }),
    ja: fileWith(japanese),
  },
  glossary,
  seed: "run-1",
  sampleSize: 5,
  samplesPerGroup: 1,
};

test("samples come only from sources translated in every language, cover each group, and repeat for the same seed", () => {
  const samples = pickReviewSamples(input);
  assert.equal(samples.length, 5);
  assert.ok(samples.every((unit) => unit.source !== "서울 행사 2"), "ja has no translation for 서울 행사 2");
  assert.deepEqual(new Set(samples.map((unit) => unit.group)), new Set(["messages", "privacy", "events", "blog-body"]));
  assert.deepEqual(pickReviewSamples(input), samples);
  assert.equal(pickReviewSamples({ ...input, sampleSize: 30 }).length, 6);
});

test("a glossary name missing from a translation is listed for review", () => {
  const misses = findGlossaryMisses(input);
  assert.deepEqual(
    misses.map((miss) => [miss.localeCode, miss.ko, miss.name]),
    [["en", "경복궁", "Gyeongbokgung Palace"]],
  );
});

test("the report shows counts, this run, glossary misses, failures, and samples side by side", () => {
  const runResults: RunResult[] = [
    {
      localeCode: "en",
      translated: 7,
      retried: 2,
      failed: 1,
      pending: 0,
      requests: 4,
      usage: { inputTokens: 1000, outputTokens: 500 },
      costUsd: 0.0123,
      stopReason: "done",
      errors: [],
    },
  ];
  const report = buildReviewReport({ ...input, runResults });
  assert.match(report, /\| en \| 7 \| 1 \| 0 \|/);
  assert.match(report, /\| ja \| 6 \| 0 \| 2 \|/);
  assert.match(report, /\| en \| 7 \| 2 \| 1 \| 4 \| \$0\.01 \| done \|/);
  assert.match(report, /\| en \| 경복궁 \| Gyeongbokgung Palace \| 1 \| `Night tour of Gyeongbok Palace` \|/);
  assert.match(report, /\| en \| events \| `숫자가 빠졌거나 바뀌었습니다: 3` \| `서울 행사 3` \|/);
  assert.match(report, /### 표본 5개/);
  // 번역문에 ```가 있어도 더 긴 울타리로 감싼다.
  assert.match(report, /````text\n## Title\n\nBody ```code```\n````/);
});

test("long sample texts are cut", () => {
  const long = "가".repeat(50);
  const longUnits = buildTranslationUnits([{ group: "events", sources: [long] }]);
  const file: TranslationFile = { entries: { [longUnits[0].key]: { source: long, text: "a".repeat(50) } } };
  const report = buildReviewReport({ ...input, units: longUnits, locales: ["en"], files: { en: file }, maxChars: 10 });
  assert.match(report, /```text\naaaaaaaaaa…\n```/);
  assert.match(report, /```text\n가{10}…\n```/);
});
