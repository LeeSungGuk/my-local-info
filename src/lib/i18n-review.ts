// 번역 검토 보고서. 일괄 번역 PR에서 사람이 번역을 사이트에 내보내기 전에 빨리 훑어보도록 만든다(AI 호출 없음).
// 담는 것: 언어별 번역·실패·남은 원문 수, 이번 실행의 새 번역·재번역·실패·비용, 용어집 이름이 번역문에 없는 곳,
// 검사를 두 번 통과하지 못한 원문, 원문과 모든 언어 번역을 나란히 둔 표본.
// 번역문은 AI가 쓴 믿지 않는 글이라 코드 블록·인라인 코드 안에만 넣는다(링크·이미지·@언급이 살아나지 않게).
import type { Glossary } from "./i18n-glossary.ts";
import type { TranslationFile } from "./i18n-store.ts";
import type { RunResult, TranslationUnit } from "./i18n-translate.ts";

export interface ReviewReportInput {
  title: string;
  units: readonly TranslationUnit[];
  locales: readonly string[];
  files: Readonly<Record<string, TranslationFile>>;
  glossary: Glossary;
  runResults?: readonly RunResult[];
  // 같은 seed면 같은 표본을 고른다.
  seed: string;
  sampleSize?: number;
  // 묶음마다 먼저 고르는 표본 수. 고정 페이지·개인정보처럼 원문이 적은 묶음도 표본에 들어가게 한다.
  samplesPerGroup?: number;
  // 표본 글 하나에 보여 줄 최대 글자 수
  maxChars?: number;
  // 용어집 확인·실패 목록에 보여 줄 최대 줄 수
  maxRows?: number;
}

const usd = (value: number) => `$${value.toFixed(2)}`;
const count = (value: number) => value.toLocaleString("en-US");

function truncate(text: string, maxChars: number) {
  const chars = [...text];
  return chars.length > maxChars ? `${chars.slice(0, maxChars).join("")}…` : text;
}

// 코드 블록 안 글이 울타리를 닫지 못하게 글 안의 가장 긴 ` 줄보다 길게 만든다.
function codeBlock(text: string) {
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((match) => match[0].length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}text\n${text}\n${fence}`;
}

// 표 칸 안 인라인 코드. 줄바꿈·`·|를 바꿔 칸과 코드가 깨지지 않게 한다.
function inlineCode(text: string, maxChars: number) {
  const flat = truncate(text.replace(/\s+/g, " ").trim(), maxChars).replace(/`/g, "'").replace(/\|/g, "\\|");
  return `\`${flat}\``;
}

function hashSeed(seed: string) {
  let hash = 2166136261;
  for (const char of seed) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// 작은 고정 난수(mulberry32). 같은 seed면 같은 순서가 나온다.
function seededRandom(seed: string) {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function translationOf(file: TranslationFile | undefined, unit: TranslationUnit) {
  const entry = file?.entries[unit.key];
  return entry && entry.source === unit.source ? entry.text : undefined;
}

// 모든 언어에 번역이 있는 원문에서 표본을 고른다. 묶음마다 samplesPerGroup개를 먼저 고르고 나머지는 무작위로 채운다.
export function pickReviewSamples(input: ReviewReportInput): TranslationUnit[] {
  const sampleSize = input.sampleSize ?? 30;
  const perGroup = input.samplesPerGroup ?? 2;
  const random = seededRandom(input.seed);
  const ready = input.units.filter((unit) => input.locales.every((code) => translationOf(input.files[code], unit) !== undefined));
  const groups = [...new Set(ready.map((unit) => unit.group))];
  const picked = new Set<TranslationUnit>();
  for (const group of groups) {
    for (const unit of shuffled(ready.filter((item) => item.group === group), random).slice(0, perGroup)) {
      if (picked.size < sampleSize) picked.add(unit);
    }
  }
  for (const unit of shuffled(ready, random)) {
    if (picked.size >= sampleSize) break;
    picked.add(unit);
  }
  const order = new Map(input.units.map((unit, index) => [unit, index]));
  return [...picked].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

export interface GlossaryMiss {
  localeCode: string;
  ko: string;
  name: string;
  unit: TranslationUnit;
  text: string;
}

// 원문에 용어집 이름(또는 다른 이름)이 있는데 번역문에 그 언어의 공식 이름이 없는 곳. 틀렸다는 뜻은 아니고 사람이 볼 곳이다.
export function findGlossaryMisses(input: Pick<ReviewReportInput, "units" | "locales" | "files" | "glossary">): GlossaryMiss[] {
  const misses: GlossaryMiss[] = [];
  for (const localeCode of input.locales) {
    for (const unit of input.units) {
      const text = translationOf(input.files[localeCode], unit);
      if (text === undefined) continue;
      for (const term of input.glossary.terms) {
        const name = term.names[localeCode];
        if (!name) continue;
        const found = [term.ko, ...(term.aliases ?? [])].find((word) => unit.source.includes(word));
        if (!found) continue;
        if (!text.toLowerCase().includes(name.toLowerCase())) misses.push({ localeCode, ko: found, name, unit, text });
      }
    }
  }
  return misses;
}

export function buildReviewReport(input: ReviewReportInput): string {
  const maxChars = input.maxChars ?? 300;
  const maxRows = input.maxRows ?? 20;
  const byKey = new Map(input.units.map((unit) => [unit.key, unit]));
  const lines: string[] = [`## ${input.title}`, ""];

  lines.push("### 번역 상태", "", "| 언어 | 번역된 원문 | 검사 2회 실패(외국어판 없음) | 남은 원문 |", "| --- | --- | --- | --- |");
  for (const localeCode of input.locales) {
    const file = input.files[localeCode];
    const translated = input.units.filter((unit) => translationOf(file, unit) !== undefined).length;
    // 다시 번역하다 실패한 원문은 예전 번역이 남아 있으므로 번역된 원문으로 센다.
    const failed = input.units.filter(
      (unit) => translationOf(file, unit) === undefined && file?.failed?.[unit.key]?.source === unit.source,
    ).length;
    lines.push(`| ${localeCode} | ${count(translated)} | ${count(failed)} | ${count(input.units.length - translated - failed)} |`);
  }
  lines.push("");

  if (input.runResults && input.runResults.length > 0) {
    lines.push("### 이번 실행", "", "| 언어 | 새 번역 | 재번역 | 검사 2회 실패 | 요청 | 비용 | 멈춘 까닭 |", "| --- | --- | --- | --- | --- | --- | --- |");
    for (const result of input.runResults) {
      lines.push(
        `| ${result.localeCode} | ${count(result.translated)} | ${count(result.retried)} | ${count(result.failed)} | ${count(result.requests)} | ${usd(result.costUsd)} | ${result.stopReason} |`,
      );
    }
    lines.push("", `합계 비용 ${usd(input.runResults.reduce((sum, result) => sum + result.costUsd, 0))}(표준가 기준).`, "");
  }

  const misses = findGlossaryMisses(input);
  lines.push("### 고유명사 확인", "");
  lines.push(
    "원문에 용어집 이름이 있는데 번역문에 그 언어의 공식 이름이 없는 곳입니다. 틀렸다는 뜻은 아니고, 다르게 옮겼는지 볼 곳입니다. 번체는 용어집 이름이 있는 항목만 봅니다.",
    "",
  );
  lines.push(
    `| 언어 | 개수 |`,
    "| --- | --- |",
    ...input.locales.map((code) => `| ${code} | ${count(misses.filter((miss) => miss.localeCode === code).length)} |`),
    "",
  );
  if (misses.length > 0) {
    // 같은 언어·이름끼리 묶어 많은 순으로 보여 준다. 예는 그 이름이 빠진 번역문 하나다.
    const byName = new Map<string, { miss: GlossaryMiss; count: number }>();
    for (const miss of misses) {
      const key = `${miss.localeCode}\u0000${miss.name}`;
      const row = byName.get(key);
      if (row) row.count += 1;
      else byName.set(key, { miss, count: 1 });
    }
    const rows = [...byName.values()].sort((a, b) => b.count - a.count);
    lines.push("| 언어 | 원문 이름 | 용어집 이름 | 곳 | 예 |", "| --- | --- | --- | --- | --- |");
    for (const { miss, count: places } of rows.slice(0, maxRows)) {
      lines.push(`| ${miss.localeCode} | ${miss.ko} | ${miss.name} | ${count(places)} | ${inlineCode(miss.text, 120)} |`);
    }
    if (rows.length > maxRows) lines.push("", `그 밖 이름 ${count(rows.length - maxRows)}개는 생략했습니다.`);
    lines.push("");
  }

  const failures = input.locales.flatMap((localeCode) =>
    Object.entries(input.files[localeCode]?.failed ?? {}).map(([key, failed]) => ({ localeCode, key, failed })),
  );
  if (failures.length > 0) {
    lines.push("### 검사를 두 번 통과하지 못한 원문", "", "| 언어 | 묶음 | 문제 | 원문 |", "| --- | --- | --- | --- |");
    for (const { localeCode, key, failed } of failures.slice(0, maxRows)) {
      lines.push(
        `| ${localeCode} | ${byKey.get(key)?.group ?? "-"} | ${inlineCode(failed.problems.join(" / "), 160)} | ${inlineCode(failed.source, 80)} |`,
      );
    }
    if (failures.length > maxRows) lines.push("", `그 밖 ${count(failures.length - maxRows)}개는 생략했습니다.`);
    lines.push("");
  }

  const samples = pickReviewSamples(input);
  lines.push(
    `### 표본 ${samples.length}개`,
    "",
    `모든 언어에 번역이 있는 원문에서 묶음마다 먼저 고르고 나머지는 무작위로 골랐습니다(seed ${input.seed}). 글이 길면 ${count(maxChars)}자에서 자릅니다.`,
    "",
  );
  samples.forEach((unit, index) => {
    lines.push(`#### ${index + 1}. ${unit.group} · ${unit.key}`, "", "원문(ko)", "", codeBlock(truncate(unit.source, maxChars)), "");
    for (const localeCode of input.locales) {
      lines.push(localeCode, "", codeBlock(truncate(translationOf(input.files[localeCode], unit) ?? "", maxChars)), "");
    }
  });
  return lines.join("\n");
}
