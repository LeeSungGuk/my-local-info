// 번역 실행기. 어떤 AI를 쓰는지 모르고 Translator 함수 하나만 부른다(실제 호출은 i18n-gemini.ts, 테스트는 가짜 번역기).
// 1. 번역 파일에 같은 원문의 번역이 있으면 건너뛴다(원문 해시 캐시). 다만 아래 번역은 다시 번역한다(pendingReason).
//    - 용어집에서 다시 맞추라고 한 용어(retranslate)가 들었는데 그 표기의 지문이 번역에 없다
//    - 틀렸다고 표시한 조각(data/i18n/corrections.json)이 번역문에 남아 있다
//    - 실패 기록이 그 뒤에 고친 검사의 문제였다(i18n-validate.ts CHECK_CHANGES)
// 2. 원문을 묶어 보내고, 돌아온 번역문을 검사한다(i18n-validate.ts). 통과하면 저장한다.
// 3. 검사에 걸린 원문은 문제를 알려 주며 하나씩 한 번 더 번역한다. 또 걸리면 실패로 적고 그 원문의 외국어판은 만들지 않는다.
// 4. 요청 한도(429)에 걸리면 기다렸다 다시 보내고, 하루 한도이거나 너무 오래 걸리면 그때까지의 결과를 저장하고 멈춘다.
//    월 지출 상한(429)은 기다려도 풀리지 않으므로 기다리지 않고 바로 멈춘다.
//    다음 실행은 저장된 번역을 건너뛰므로 멈춘 곳부터 이어진다.
// 5. 한 번에 번역할 원문 수, 비용, 시간 상한을 넘기기 전에 멈춘다.
import { correctionFingerprint, correctionsFor, type TranslationCorrection } from "./i18n-corrections.ts";
import { glossaryName, requiredGlossaryMarks, type Glossary } from "./i18n-glossary.ts";
import { sourceKey, type TranslationEntry, type TranslationFile } from "./i18n-store.ts";
import { CHECK_VERSION, isOutdatedFailure, translationProblems } from "./i18n-validate.ts";

export interface TranslationUnit {
  key: string;
  source: string;
  group: string;
  markdown: boolean;
}

export interface SourceGroup {
  group: string;
  markdown?: boolean;
  sources: readonly string[];
}

// 앞 묶음이 먼저 번역된다. 같은 원문은 처음 나온 묶음에만 둔다.
export function buildTranslationUnits(groups: readonly SourceGroup[]): TranslationUnit[] {
  const units = new Map<string, TranslationUnit>();
  for (const { group, markdown = false, sources } of groups) {
    for (const source of sources) {
      const key = sourceKey(source);
      if (!units.has(key)) units.set(key, { key, source, group, markdown });
    }
  }
  return [...units.values()];
}

// ─── 번역기 ───

export interface GlossaryHint {
  ko: string;
  name: string;
  // 번체 이름이 없어 간체 공식 이름을 준 경우
  fromSimplified?: boolean;
}

export interface TranslatorRequest {
  localeCode: string;
  markdown: boolean;
  items: Array<{ id: string; source: string }>;
  glossary: GlossaryHint[];
  // 다시 번역할 때 지난 번역문의 문제
  problems?: string[];
}

export interface TranslatorUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface TranslatorResponse {
  items: Array<{ id: string; text: string }>;
  usage?: TranslatorUsage;
}

export type Translator = (request: TranslatorRequest) => Promise<TranslatorResponse>;

// 요청 한도. daily는 오늘 더 보낼 수 없다는 뜻이다.
export class RateLimitError extends Error {
  readonly retryAfterMs: number | null;
  readonly daily: boolean;

  constructor(message: string, retryAfterMs: number | null, daily: boolean) {
    super(message);
    this.name = "RateLimitError";
    this.retryAfterMs = retryAfterMs;
    this.daily = daily;
  }
}

// 월 지출 상한. 상한을 올리기 전에는 기다려도 풀리지 않는다. 바로 멈추고 그때까지의 번역을 저장한다.
export class SpendingCapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpendingCapError";
  }
}

// 다시 보내도 소용없는 오류(키·모델 설정 등). 바로 멈춘다.
export class FatalTranslatorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FatalTranslatorError";
  }
}

// 그 원문에 나오는 용어집 이름만 넣는다. 번체는 대만 통용 표기로 바꾸도록 간체 공식 이름을 준다.
export function glossaryHintsFor(glossary: Glossary, localeCode: string, sources: readonly string[]): GlossaryHint[] {
  const hints: GlossaryHint[] = [];
  for (const term of glossary.terms) {
    const words = [term.ko, ...(term.aliases ?? [])];
    const found = words.filter((word) => sources.some((source) => source.includes(word)));
    if (found.length === 0) continue;
    const name = glossaryName(term, localeCode);
    if (!name) continue;
    for (const ko of found) hints.push({ ko, name: name.name, ...(name.fromSimplified ? { fromSimplified: true } : {}) });
  }
  return hints;
}

// ─── 묶기 ───

export interface BatchLimits {
  maxItems: number;
  maxChars: number;
}

export const DEFAULT_BATCH_LIMITS: BatchLimits = { maxItems: 40, maxChars: 3000 };

// Markdown 문서와 긴 원문은 혼자 보낸다. 나머지는 개수와 글자 수 상한 안에서 차례대로 묶는다.
export function makeBatches(units: readonly TranslationUnit[], limits: BatchLimits = DEFAULT_BATCH_LIMITS): TranslationUnit[][] {
  const batches: TranslationUnit[][] = [];
  let current: TranslationUnit[] = [];
  let chars = 0;
  for (const unit of units) {
    const length = [...unit.source].length;
    if (unit.markdown || length >= limits.maxChars) {
      if (current.length > 0) batches.push(current);
      batches.push([unit]);
      current = [];
      chars = 0;
      continue;
    }
    if (current.length >= limits.maxItems || chars + length > limits.maxChars) {
      batches.push(current);
      current = [];
      chars = 0;
    }
    current.push(unit);
    chars += length;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

// ─── 비용 추정 ───

export interface Prices {
  inputPerMillion: number;
  outputPerMillion: number;
}

// gemini-helium 표준가(1M 토큰당 USD). 생각 토큰은 출력 값으로 친다.
export const HELIUM_PRICES: Prices = { inputPerMillion: 1.5, outputPerMillion: 7.5 };

// 공백을 뺀 글자 수 × 0.79. 1단계에서 countTokens로 잰 원문 643,724토큰에 맞춘 값이다(묶음별 오차 ±20%).
export function estimateTokens(text: string): number {
  return Math.ceil(text.replace(/\s/g, "").length * 0.79);
}

// 원문 1토큰당 번역문 토큰(1단계 표본을 gemini-4-hydrogen으로 실측). JSON 감싸기 1.08배, 생각 토큰 1.2배를 곱한다.
export const OUTPUT_RATIO: Record<string, number> = { en: 0.935, ja: 0.959, "zh-hans": 0.876, "zh-hant": 0.94 };
export const OUTPUT_OVERHEAD = 1.08 * 1.2;
// 지시문(약 700토큰)과 용어집 이름 하나(약 15토큰)
export const PROMPT_TOKENS = 700;
export const GLOSSARY_HINT_TOKENS = 15;

export function estimateRequest(
  localeCode: string,
  batch: readonly TranslationUnit[],
  hints: number,
  prices: Prices = HELIUM_PRICES,
): TranslatorUsage & { costUsd: number } {
  const sourceTokens = batch.reduce((sum, unit) => sum + estimateTokens(unit.source), 0);
  const inputTokens = PROMPT_TOKENS + hints * GLOSSARY_HINT_TOKENS + Math.ceil(sourceTokens * 1.08);
  const outputTokens = Math.ceil(sourceTokens * (OUTPUT_RATIO[localeCode] ?? 1) * OUTPUT_OVERHEAD);
  return { inputTokens, outputTokens, costUsd: usageCost({ inputTokens, outputTokens }, prices) };
}

export function usageCost(usage: TranslatorUsage, prices: Prices = HELIUM_PRICES): number {
  return (usage.inputTokens * prices.inputPerMillion + usage.outputTokens * prices.outputPerMillion) / 1e6;
}

// ─── 실행 ───

export interface RunLimits {
  // 이번 실행에서 새로 번역(시도)할 원문 수 상한
  maxUnits?: number;
  maxCostUsd?: number;
  // 이 시각(밀리초)이 지나면 새 요청을 보내지 않는다
  deadline?: number;
  // 한도에 걸렸을 때 한 번에 기다리는 최대 시간과 연달아 기다리는 횟수
  maxWaitMs?: number;
  maxRateLimitWaits?: number;
  // 일시 오류(5xx, 연결 끊김)를 다시 보내는 횟수
  maxTransientRetries?: number;
}

export type StopReason = "done" | "max-units" | "max-cost" | "deadline" | "rate-limit" | "spending-cap" | "error";

export interface RunResult {
  localeCode: string;
  translated: number;
  // 첫 번역이 검사에 걸려 다시 번역한 원문 수(다시 번역해 통과한 것과 또 걸린 것 모두)
  retried: number;
  failed: number;
  pending: number;
  requests: number;
  usage: TranslatorUsage;
  costUsd: number;
  stopReason: StopReason;
  errors: string[];
}

// 여러 언어가 함께 쓰는 상한 사용량. 요청을 보내기 전에 추정 비용을 미리 잡고, 응답 뒤 실제 사용량으로 고친다.
// 실제 비용이 추정보다 크게 나오면 그 비율만큼 다음 요청의 추정을 키운다(estimatedUsd·actualUsd).
export interface RunBudget {
  costUsd: number;
  units: number;
  estimatedUsd?: number;
  actualUsd?: number;
}

function costScale(budget: RunBudget) {
  return budget.estimatedUsd ? Math.max(1, (budget.actualUsd ?? 0) / budget.estimatedUsd) : 1;
}

export interface TranslateLocaleOptions {
  localeCode: string;
  units: readonly TranslationUnit[];
  file: TranslationFile;
  translator: Translator;
  glossary: Glossary;
  corrections?: readonly TranslationCorrection[];
  limits?: RunLimits;
  prices?: Prices;
  batchLimits?: BatchLimits;
  retryFailed?: boolean;
  budget?: RunBudget;
  today: string;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  save?: (file: TranslationFile) => void;
  log?: (message: string) => void;
}

// 지금 원문 목록에 없는 번역·실패 기록을 지운다. 지운 개수를 돌려준다.
export function pruneTranslationFile(file: TranslationFile, units: readonly TranslationUnit[]): number {
  const keys = new Set(units.map((unit) => unit.key));
  let removed = 0;
  for (const record of [file.entries, file.failed ?? {}]) {
    for (const key of Object.keys(record)) {
      if (!keys.has(key)) {
        delete record[key];
        removed += 1;
      }
    }
  }
  return removed;
}

// ─── 번역할 원문 ───

// 이번 실행에서 번역하는 까닭.
// new: 번역이 없다. glossary: 다시 맞출 용어집 표기를 맞추지 않았다. correction: 틀렸다고 표시한 조각이 남았다.
// check: 그 뒤에 고친 검사의 문제로 실패했다. retry-failed: --retry-failed로 실패한 원문을 다시 시도한다.
export type PendingReason = "new" | "glossary" | "correction" | "check" | "retry-failed";

export interface PendingContext {
  localeCode: string;
  glossary: Glossary;
  corrections?: readonly TranslationCorrection[];
  retryFailed?: boolean;
}

function missingGlossaryMarks(context: PendingContext, source: string, done: readonly string[] = []) {
  const have = new Set(done);
  return requiredGlossaryMarks(context.glossary, context.localeCode, source).some((mark) => !have.has(mark));
}

// 있는 번역에 아직 남은 틀린 번역 표시
function openCorrections(unit: TranslationUnit, entry: TranslationEntry, context: PendingContext) {
  return correctionsFor(context.corrections ?? [], context.localeCode, unit.key).filter((item) => entry.text.includes(item.wrong));
}

function untriedCorrection(unit: TranslationUnit, entry: TranslationEntry, context: PendingContext, tried: readonly string[] = []) {
  const have = new Set(tried);
  return openCorrections(unit, entry, context).some((item) => !have.has(correctionFingerprint(item)));
}

// 있는 번역을 다시 번역해야 하는 까닭
function staleReason(unit: TranslationUnit, entry: TranslationEntry, context: PendingContext): PendingReason | undefined {
  if (openCorrections(unit, entry, context).length > 0) return "correction";
  if (missingGlossaryMarks(context, unit.source, entry.glossary)) return "glossary";
  return undefined;
}

// 이 원문을 이번에 번역할 까닭. 번역하지 않으면 undefined다.
// 검사를 두 번 통과하지 못한 원문은 같은 조건으로 다시 사지 않는다. 그 뒤에 검사를 고쳤거나, 맞출 용어집 표기가 바뀌었거나,
// 남은 틀린 번역 표시를 새로 적었을(또는 고쳤을) 때만 한 번 더 번역한다.
// 다시 번역하다 실패한 원문은 예전 번역을 그대로 보여 준다.
export function pendingReason(unit: TranslationUnit, file: TranslationFile, context: PendingContext): PendingReason | undefined {
  const entry = file.entries[unit.key];
  const hasEntry = entry?.source === unit.source;
  const stale = hasEntry ? staleReason(unit, entry, context) : undefined;
  if (hasEntry && !stale) return undefined;
  const failed = file.failed?.[unit.key];
  if (failed?.source === unit.source) {
    if (context.retryFailed) return "retry-failed";
    if (isOutdatedFailure(context.localeCode, failed)) return "check";
    if (missingGlossaryMarks(context, unit.source, failed.glossary)) return "glossary";
    if (hasEntry && untriedCorrection(unit, entry, context, failed.corrections)) return "correction";
    return undefined;
  }
  return stale ?? "new";
}

export function pendingUnits(units: readonly TranslationUnit[], file: TranslationFile, context: PendingContext): TranslationUnit[] {
  return units.filter((unit) => pendingReason(unit, file, context) !== undefined);
}

class StopRun extends Error {
  readonly reason: StopReason;

  constructor(reason: StopReason) {
    super(reason);
    this.reason = reason;
  }
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function translateLocale(options: TranslateLocaleOptions): Promise<RunResult> {
  const {
    localeCode,
    units,
    file,
    translator,
    glossary,
    corrections = [],
    limits = {},
    prices = HELIUM_PRICES,
    batchLimits = DEFAULT_BATCH_LIMITS,
    retryFailed = false,
    budget = { costUsd: 0, units: 0 },
    today,
    now = Date.now,
    sleep = defaultSleep,
    save = () => {},
    log = () => {},
  } = options;
  const maxWaitMs = limits.maxWaitMs ?? 120_000;
  const maxRateLimitWaits = limits.maxRateLimitWaits ?? 6;
  const maxTransientRetries = limits.maxTransientRetries ?? 2;
  file.failed ??= {};

  const result: RunResult = {
    localeCode,
    translated: 0,
    retried: 0,
    failed: 0,
    pending: 0,
    requests: 0,
    usage: { inputTokens: 0, outputTokens: 0 },
    costUsd: 0,
    stopReason: "done",
    errors: [],
  };
  const context: PendingContext = { localeCode, glossary, corrections, retryFailed };
  const pending = pendingUnits(units, file, context);

  // 한도·일시 오류를 처리하며 한 번 보낸다. 더 보낼 수 없으면 StopRun을 던진다.
  async function send(request: TranslatorRequest, baseEstimateUsd: number): Promise<TranslatorResponse> {
    let rateLimitWaits = 0;
    let transientRetries = 0;
    for (;;) {
      const estimateUsd = baseEstimateUsd * costScale(budget);
      if (limits.deadline !== undefined && now() >= limits.deadline) throw new StopRun("deadline");
      if (limits.maxCostUsd !== undefined && budget.costUsd + estimateUsd > limits.maxCostUsd) throw new StopRun("max-cost");
      budget.costUsd += estimateUsd;
      result.requests += 1;
      try {
        const response = await translator(request);
        const usage = response.usage;
        const spent = usage ? usageCost(usage, prices) : estimateUsd;
        if (usage) {
          result.usage.inputTokens += usage.inputTokens;
          result.usage.outputTokens += usage.outputTokens;
        }
        result.costUsd += spent;
        budget.costUsd += spent - estimateUsd;
        budget.estimatedUsd = (budget.estimatedUsd ?? 0) + baseEstimateUsd;
        budget.actualUsd = (budget.actualUsd ?? 0) + spent;
        return response;
      } catch (error) {
        // 한도·오류 응답은 요금이 붙지 않으므로 잡아 둔 비용을 돌려놓는다.
        budget.costUsd -= estimateUsd;
        if (error instanceof SpendingCapError) {
          result.errors.push(error.message);
          throw new StopRun("spending-cap");
        }
        if (error instanceof RateLimitError) {
          rateLimitWaits += 1;
          if (error.daily || rateLimitWaits > maxRateLimitWaits) {
            result.errors.push(error.message);
            throw new StopRun("rate-limit");
          }
          const waitMs = Math.min(error.retryAfterMs ?? 2 ** rateLimitWaits * 5_000, maxWaitMs);
          if (limits.deadline !== undefined && now() + waitMs >= limits.deadline) throw new StopRun("deadline");
          log(`요청 한도에 걸려 ${Math.round(waitMs / 1000)}초 기다립니다(${rateLimitWaits}/${maxRateLimitWaits}).`);
          await sleep(waitMs);
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof FatalTranslatorError || transientRetries >= maxTransientRetries) {
          result.errors.push(message);
          throw new StopRun("error");
        }
        transientRetries += 1;
        log(`번역 요청 오류로 다시 보냅니다(${transientRetries}/${maxTransientRetries}): ${message}`);
        await sleep(2 ** transientRetries * 2_000);
      }
    }
  }

  // 맞춘 용어집 표기의 지문을 함께 남긴다. 다음 실행은 이 지문으로 다시 번역할지 정한다.
  function glossaryMarks(unit: TranslationUnit) {
    const marks = requiredGlossaryMarks(glossary, localeCode, unit.source);
    return marks.length > 0 ? { glossary: marks } : {};
  }

  function correctionMarks(unit: TranslationUnit) {
    const marks = correctionsFor(corrections, localeCode, unit.key).map(correctionFingerprint).sort();
    return marks.length > 0 ? { corrections: marks } : {};
  }

  function accept(unit: TranslationUnit, text: string) {
    file.entries[unit.key] = { source: unit.source, text, ...glossaryMarks(unit) };
    delete file.failed![unit.key];
    result.translated += 1;
  }

  function problemsOf(unit: TranslationUnit, text: string) {
    const avoid = correctionsFor(corrections, localeCode, unit.key).map(({ wrong, reason }) => ({ text: wrong, reason }));
    return translationProblems(unit.source, text, { localeCode, markdown: unit.markdown, avoid });
  }

  async function translateBatch(batch: TranslationUnit[]) {
    const markdown = batch.some((unit) => unit.markdown);
    const glossaryHints = glossaryHintsFor(glossary, localeCode, batch.map((unit) => unit.source));
    const request: TranslatorRequest = {
      localeCode,
      markdown,
      items: batch.map((unit, index) => ({ id: String(index), source: unit.source })),
      glossary: glossaryHints,
    };
    const response = await send(request, estimateRequest(localeCode, batch, glossaryHints.length, prices).costUsd);
    const texts = new Map(response.items.map((item) => [item.id, item.text]));

    for (const [index, unit] of batch.entries()) {
      const text = texts.get(String(index)) ?? "";
      const problems = problemsOf(unit, text);
      if (problems.length === 0) {
        accept(unit, text);
        continue;
      }
      // 한 번 더: 문제를 알려 주고 그 원문만 보낸다.
      result.retried += 1;
      const hints = glossaryHintsFor(glossary, localeCode, [unit.source]);
      const retry = await send(
        { localeCode, markdown: unit.markdown, items: [{ id: "0", source: unit.source }], glossary: hints, problems },
        estimateRequest(localeCode, [unit], hints.length, prices).costUsd,
      );
      const retryText = retry.items.find((item) => item.id === "0")?.text ?? "";
      const retryProblems = problemsOf(unit, retryText);
      if (retryProblems.length === 0) {
        accept(unit, retryText);
      } else {
        file.failed![unit.key] = {
          source: unit.source,
          problems: retryProblems,
          failedOn: today,
          check: CHECK_VERSION,
          ...glossaryMarks(unit),
          ...correctionMarks(unit),
        };
        result.failed += 1;
        log(`검사를 두 번 통과하지 못해 건너뜁니다(${unit.group}): ${retryProblems.join(" / ")}`);
      }
    }
  }

  try {
    for (const batch of makeBatches(pending, batchLimits)) {
      let current = batch;
      if (limits.maxUnits !== undefined) {
        const room = limits.maxUnits - budget.units;
        if (room <= 0) throw new StopRun("max-units");
        current = batch.slice(0, room);
      }
      budget.units += current.length;
      await translateBatch(current);
      save(file);
      if (current.length < batch.length) throw new StopRun("max-units");
    }
  } catch (error) {
    if (!(error instanceof StopRun)) throw error;
    result.stopReason = error.reason;
    save(file);
  }

  result.pending = pendingUnits(units, file, { ...context, retryFailed: false }).length;
  return result;
}
