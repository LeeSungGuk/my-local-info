// 사이트 번역 도구. 고정 글(i18n-sources.ts)과 항목 원문(i18n-items.ts)을 외국어로 옮겨 data/i18n/{언어}.json에 쌓는다.
//
//   node scripts/translate-site.mts --estimate            남은 번역의 예상 토큰·비용·시간만 계산한다(AI를 부르지 않는다)
//   node scripts/translate-site.mts --max-units 300 --max-cost-usd 1 --max-minutes 10
//
// 옵션(괄호는 같은 뜻의 환경 변수):
//   --locales en,ja (I18N_LOCALES)       번역할 언어(기본 모두)
//   --groups events,blog-body (I18N_GROUPS) 번역할 원문 묶음(기본 모두). 묶음 이름은 --estimate 출력에 있다
//   --max-units N (I18N_MAX_UNITS)       이번 실행에서 새로 번역할 원문 수 상한(모든 언어 합)
//   --max-cost-usd X (I18N_MAX_COST_USD) 이번 실행의 비용 상한(모든 언어 합, 표준가 기준)
//   --max-minutes M (I18N_MAX_MINUTES)   이 시간이 지나면 새 요청을 보내지 않는다
//   --concurrency N                      동시에 번역할 언어 수(기본 4)
//   --retry-failed                       검사를 두 번 통과하지 못해 건너뛴 원문도 다시 번역한다
//   --no-prune                           지금 원문 목록에 없는 번역을 지우지 않는다
//   --model M (I18N_TRANSLATION_MODEL)   기본 gemini-4-hydrogen
//   --result-json 파일                    번역 결과(언어별 새 번역·재번역·실패·비용)를 JSON으로 남긴다
//
// 다시 번역: 아래 번역은 옵션 없이 다음 실행이 다시 번역한다(i18n-translate.ts pendingReason). --estimate가 까닭별 수와 비용을 보여 준다.
//   용어집에서 retranslate에 그 언어를 적은 용어가 든 번역, data/i18n/corrections.json에 틀렸다고 적은 번역,
//   그 뒤에 고친 검사의 문제로 실패한 원문(i18n-validate.ts CHECK_CHANGES).
//   다시 번역하다 실패하면 실패 기록에 검사 판·용어집 지문·틀린 번역 표시 지문을 남겨 같은 조건으로 다시 사지 않는다.
//
//   node scripts/translate-site.mts --review 보고서.md [--result-json 파일] [--review-chars 300] [--review-seed 값]
//     번역 검토 보고서(상태 표, 이번 실행, 고유명사 확인, 실패 원문, 표본 30개)를 쓴다(AI를 부르지 않는다)
//
// 키는 GEMINI_API_KEY 환경 변수로만 받는다. 키 값은 어디에도 출력하지 않는다.
// 한도·상한에 걸려 멈추면 그때까지의 번역을 저장하고 0으로 끝난다. 다시 실행하면 남은 원문부터 이어서 한다.
// Gemini 월 지출 상한(429)은 기다리지 않고 바로 멈춘다. 상한을 올린 뒤 다시 실행해야 이어진다.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { readCorrections } from "../src/lib/i18n-corrections.ts";
import { createGeminiTranslator, DEFAULT_TRANSLATION_MODEL } from "../src/lib/i18n-gemini.ts";
import { readGlossary } from "../src/lib/i18n-glossary.ts";
import { buildReviewReport } from "../src/lib/i18n-review.ts";
import { getItemTranslationGroups } from "../src/lib/i18n-items.ts";
import { FOREIGN_LOCALES } from "../src/lib/i18n-locales.ts";
import { TRANSLATION_SOURCE_GROUPS } from "../src/lib/i18n-sources.ts";
import { getI18nDataDir, readTranslationFile, writeTranslationFile } from "../src/lib/i18n-store.ts";
import {
  buildTranslationUnits,
  DEFAULT_BATCH_LIMITS,
  estimateRequest,
  glossaryHintsFor,
  makeBatches,
  pendingReason,
  pruneTranslationFile,
  translateLocale,
  type PendingReason,
  type RunBudget,
  type RunResult,
  type SourceGroup,
  type TranslationUnit,
} from "../src/lib/i18n-translate.ts";

const { values: args } = parseArgs({
  options: {
    estimate: { type: "boolean", default: false },
    locales: { type: "string" },
    groups: { type: "string" },
    "max-units": { type: "string" },
    "max-cost-usd": { type: "string" },
    "max-minutes": { type: "string" },
    concurrency: { type: "string" },
    "retry-failed": { type: "boolean", default: false },
    "no-prune": { type: "boolean", default: false },
    model: { type: "string" },
    "result-json": { type: "string" },
    review: { type: "string" },
    "review-chars": { type: "string" },
    "review-seed": { type: "string" },
  },
});

function numberOption(value: string | undefined, envName: string): number | undefined {
  const raw = value ?? process.env[envName];
  if (raw === undefined || raw === "") return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${envName} 값이 숫자가 아닙니다.`);
  return parsed;
}

function fail(message: string): never {
  console.error(`[번역] ${message}`);
  process.exit(1);
}

const allLocales = FOREIGN_LOCALES.map((locale) => locale.code);
const listOption = (value: string | undefined, envName: string) =>
  (value ?? process.env[envName] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
const requestedLocales = listOption(args.locales, "I18N_LOCALES");
const locales = requestedLocales.length > 0 ? requestedLocales : allLocales;
for (const code of locales) if (!allLocales.includes(code)) fail(`알 수 없는 언어입니다: ${code}`);

// 화면 글자와 고정 페이지 → 행사 → 혜택 카드 → 먹거리 → 블로그 글 머리 → 블로그 본문 순서로 번역한다.
const sourceGroups: SourceGroup[] = [
  ...TRANSLATION_SOURCE_GROUPS.map(({ group, sources }) => ({ group, sources: sources() })),
  ...getItemTranslationGroups().map(({ group, markdown, items }) => ({
    group,
    markdown,
    sources: items.flatMap((item) => item.sources),
  })),
];
const groupNames = sourceGroups.map((group) => group.group);
const requestedGroups = listOption(args.groups, "I18N_GROUPS");
const selectedGroups = requestedGroups.length > 0 ? requestedGroups : groupNames;
for (const name of selectedGroups) if (!groupNames.includes(name)) fail(`알 수 없는 묶음입니다: ${name} (있는 묶음: ${groupNames.join(", ")})`);

const allUnits = buildTranslationUnits(sourceGroups);
const units = allUnits.filter((unit) => selectedGroups.includes(unit.group));
const glossary = readGlossary();
const corrections = readCorrections();
const dataDir = getI18nDataDir();
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

const usd = (value: number) => `$${value.toFixed(2)}`;
const count = (value: number) => value.toLocaleString("en-US");

// 응답 시간 추정: 요청마다 2초 + 출력 240토큰/초(1단계 표본 실측: 출력·생각 1,726토큰 요청이 평균 7.1초)
function estimateSeconds(outputTokens: number) {
  return 2 + outputTokens / 240;
}

const REASON_LABELS: Record<PendingReason, string> = {
  new: "새 원문",
  glossary: "용어집 표기 맞추기",
  correction: "틀렸다고 표시한 번역",
  check: "고친 검사로 다시(실패 기록)",
  "retry-failed": "--retry-failed",
};

function estimate() {
  const concurrency = numberOption(args.concurrency, "I18N_CONCURRENCY") ?? 4;
  const rows: string[] = [];
  let totalCost = 0;
  let totalSeconds = 0;
  let totalRequests = 0;
  const byGroup = new Map<string, { units: number; chars: number; costUsd: number; requests: number }>();
  // 까닭별(언어 × 까닭) 원문 수와 비용. 묶음이 섞인 요청은 글자 수 비율로 나눠 센다.
  const byReason = new Map<string, { units: number; costUsd: number }>();
  for (const localeCode of locales) {
    const file = readTranslationFile(localeCode, dataDir);
    const context = { localeCode, glossary, corrections, retryFailed: args["retry-failed"] };
    const reasons = new Map<string, PendingReason>();
    for (const unit of units) {
      const reason = pendingReason(unit, file, context);
      if (reason) reasons.set(unit.key, reason);
    }
    const pending = units.filter((unit) => reasons.has(unit.key));
    let cost = 0;
    let input = 0;
    let output = 0;
    let seconds = 0;
    const batches = makeBatches(pending, DEFAULT_BATCH_LIMITS);
    for (const batch of batches) {
      const hints = glossaryHintsFor(glossary, localeCode, batch.map((unit) => unit.source)).length;
      const request = estimateRequest(localeCode, batch, hints);
      cost += request.costUsd;
      input += request.inputTokens;
      output += request.outputTokens;
      seconds += estimateSeconds(request.outputTokens);
      // 묶음이 섞인 요청은 글자 수 비율로 나눠 센다.
      const batchChars = batch.reduce((sum: number, unit: TranslationUnit) => sum + [...unit.source].length, 0) || 1;
      for (const unit of batch) {
        const chars = [...unit.source].length;
        const group = byGroup.get(unit.group) ?? { units: 0, chars: 0, costUsd: 0, requests: 0 };
        group.units += 1;
        group.chars += chars;
        group.costUsd += (request.costUsd * chars) / batchChars;
        group.requests += chars / batchChars;
        byGroup.set(unit.group, group);
        const reasonKey = `${localeCode}\0${reasons.get(unit.key)}`;
        const reason = byReason.get(reasonKey) ?? { units: 0, costUsd: 0 };
        reason.units += 1;
        reason.costUsd += (request.costUsd * chars) / batchChars;
        byReason.set(reasonKey, reason);
      }
    }
    totalCost += cost;
    totalSeconds += seconds;
    totalRequests += batches.length;
    rows.push(
      `| ${localeCode} | ${count(pending.length)} | ${count(batches.length)} | ${count(input)} | ${count(output)} | ${usd(cost)} | ${(seconds / 3600).toFixed(1)}시간 |`,
    );
  }
  const lines = [
    `## 번역 예상 (${today}, ${args.model ?? process.env.I18N_TRANSLATION_MODEL ?? DEFAULT_TRANSLATION_MODEL} 표준가, AI 호출 없음)`,
    "",
    "| 언어 | 남은 원문 | 요청 | 입력 토큰 | 출력 토큰(생각 포함) | 비용 | 혼자 돌 때 시간 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    `| 합계 | | ${count(totalRequests)} | | | ${usd(totalCost)} | ${(totalSeconds / 3600).toFixed(1)}시간, ${concurrency}개 언어 동시 약 ${(totalSeconds / 3600 / Math.min(concurrency, locales.length)).toFixed(1)}시간 |`,
    "",
    "| 묶음(모든 언어 합) | 원문 | 글자 | 요청 | 비용 |",
    "| --- | --- | --- | --- | --- |",
    ...[...byGroup.entries()].map(
      ([group, value]) => `| ${group} | ${count(value.units)} | ${count(value.chars)} | ${count(Math.round(value.requests))} | ${usd(value.costUsd)} |`,
    ),
    "",
    "| 언어 | 번역할 까닭 | 원문 | 비용 |",
    "| --- | --- | --- | --- |",
    ...[...byReason.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => {
        const [localeCode, reason] = key.split("\0") as [string, PendingReason];
        return `| ${localeCode} | ${REASON_LABELS[reason]} | ${count(value.units)} | $${value.costUsd.toFixed(4)} |`;
      }),
  ];
  report(lines);
}

function report(lines: string[]) {
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
}

const STOP_LABELS: Record<RunResult["stopReason"], string> = {
  done: "끝",
  "max-units": "원문 수 상한",
  "max-cost": "비용 상한",
  deadline: "시간 상한",
  "rate-limit": "요청 한도(다음 실행에서 이어서)",
  "spending-cap": "월 지출 상한(상한을 올린 뒤 다시 실행)",
  error: "오류",
};

async function run() {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  if (!apiKey) fail("GEMINI_API_KEY가 없습니다. 예상만 보려면 --estimate를 쓰세요.");
  const model = args.model ?? process.env.I18N_TRANSLATION_MODEL ?? DEFAULT_TRANSLATION_MODEL;
  const translator = createGeminiTranslator({ apiKey, model });
  const maxMinutes = numberOption(args["max-minutes"], "I18N_MAX_MINUTES");
  const limits = {
    maxUnits: numberOption(args["max-units"], "I18N_MAX_UNITS"),
    maxCostUsd: numberOption(args["max-cost-usd"], "I18N_MAX_COST_USD"),
    deadline: maxMinutes === undefined ? undefined : Date.now() + maxMinutes * 60_000,
  };
  const concurrency = Math.max(1, numberOption(args.concurrency, "I18N_CONCURRENCY") ?? 4);
  const budget: RunBudget = { costUsd: 0, units: 0 };
  const before = new Map(locales.map((code) => [code, readFileOrEmpty(code)]));

  console.log(
    `[번역] ${model}, 언어 ${locales.join(", ")}, 묶음 ${selectedGroups.length}개, 원문 ${count(units.length)}개. 상한: 원문 ${limits.maxUnits ?? "없음"}개, 비용 ${limits.maxCostUsd === undefined ? "없음" : usd(limits.maxCostUsd)}, 시간 ${maxMinutes ?? "없음"}분`,
  );

  const queue = [...locales];
  const results: RunResult[] = [];
  async function worker() {
    for (let localeCode = queue.shift(); localeCode; localeCode = queue.shift()) {
      const file = readTranslationFile(localeCode, dataDir);
      if (!args["no-prune"]) {
        const removed = pruneTranslationFile(file, allUnits);
        if (removed > 0) console.log(`[번역] ${localeCode}: 지금 원문에 없는 번역 ${removed}개를 지웁니다.`);
      }
      const result = await translateLocale({
        localeCode,
        units,
        file,
        translator,
        glossary,
        corrections,
        limits,
        budget,
        retryFailed: args["retry-failed"],
        today,
        save: (next) => writeTranslationFile(localeCode, next, dataDir),
        log: (message) => console.log(`[번역] ${localeCode}: ${message}`),
      });
      writeTranslationFile(localeCode, file, dataDir);
      results.push(result);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, locales.length) }, worker));

  const changed = locales.some((code) => readFileOrEmpty(code) !== before.get(code));
  results.sort((a, b) => locales.indexOf(a.localeCode) - locales.indexOf(b.localeCode));
  report([
    `## 번역 결과 (${today}, ${model})`,
    "",
    "| 언어 | 새 번역 | 건너뜀(검사 2회 실패) | 남은 원문 | 요청 | 비용 | 멈춘 까닭 |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...results.map(
      (result) =>
        `| ${result.localeCode} | ${count(result.translated)} | ${count(result.failed)} | ${count(result.pending)} | ${count(result.requests)} | ${usd(result.costUsd)} | ${STOP_LABELS[result.stopReason]} |`,
    ),
    "",
    `합계 비용 ${usd(results.reduce((sum, result) => sum + result.costUsd, 0))}. 번역 파일 ${changed ? "바뀜" : "그대로"}.`,
    ...results.flatMap((result) => result.errors.map((error) => `- ${result.localeCode} 오류: ${error}`)),
  ]);
  if (process.env.GITHUB_ACTIONS && results.some((result) => result.stopReason === "spending-cap")) {
    console.log("::warning::Gemini 월 지출 상한에 걸려 바로 멈췄습니다. 기다려도 풀리지 않습니다. 상한을 올린 뒤 다시 실행하세요.");
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  if (args["result-json"]) writeFileSync(args["result-json"], `${JSON.stringify(results, null, 2)}\n`);
  // 키·모델 설정 오류처럼 다시 해도 소용없는 오류만 실패로 끝낸다. 한도·상한은 정상 멈춤이다.
  if (results.some((result) => result.stopReason === "error")) process.exit(1);
}

function readFileOrEmpty(localeCode: string) {
  try {
    return readFileSync(path.join(dataDir, `${localeCode}.json`), "utf8");
  } catch {
    return "";
  }
}

// 번역 검토 보고서. 일괄 번역 PR 본문과 실행 요약에 쓴다.
function review(outputPath: string) {
  const resultPath = args["result-json"];
  const runResults = resultPath && existsSync(resultPath) ? (JSON.parse(readFileSync(resultPath, "utf8")) as RunResult[]) : undefined;
  const markdown = buildReviewReport({
    title: `번역 검토 (${today})`,
    units,
    locales,
    files: Object.fromEntries(locales.map((code) => [code, readTranslationFile(code, dataDir)])),
    glossary,
    runResults,
    seed: args["review-seed"] ?? today,
    maxChars: numberOption(args["review-chars"], "I18N_REVIEW_CHARS") ?? 300,
  });
  writeFileSync(outputPath, `${markdown}\n`);
  console.log(`[번역] 검토 보고서를 썼습니다: ${outputPath} (${count(markdown.length)}자)`);
}

if (args.review) review(args.review);
else if (args.estimate) estimate();
else await run();
