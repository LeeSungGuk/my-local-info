// 번역문 검사. 번역 도구가 저장 전에 돌리고, 문제가 있으면 한 번 다시 번역한다(i18n-translate.ts).
// 본다: 빈 번역, 자리 표시, 주소(URL), 숫자 값, 괄호 밖 한글, 생각 글이 새어 나온 흔적, 문장 수, Markdown 구조.
// 문제 문장은 운영 로그에 남으므로 한국어로 짧게 쓴다.

const HANGUL = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;
const URL_PATTERN = /https?:\/\/[^\s<>"'`)\]]+/g;
const PLACEHOLDER = /\{(\w+)\}/g;

export interface ValidationOptions {
  localeCode: string;
  // 블로그 본문처럼 Markdown 문서인 원문
  markdown?: boolean;
}

function trimUrl(url: string) {
  return url.replace(/[.,;:!?。、，]+$/, "");
}

export function extractUrls(text: string): string[] {
  return [...text.matchAll(URL_PATTERN)].map((match) => trimUrl(match[0]));
}

function withoutUrls(text: string) {
  return text.replace(URL_PATTERN, " ");
}

function placeholders(text: string) {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1]).sort();
}

// ─── 숫자 ───

// 긴 단위를 먼저 둔다(정규식이 앞에서부터 고른다).
const KOREAN_UNITS: Record<string, number> = { 천만: 1e7, 백만: 1e6, 십만: 1e5, 억: 1e8, 만: 1e4, 천: 1e3 };
const CJK_UNITS: Record<string, number> = { 千万: 1e7, 千萬: 1e7, 百万: 1e6, 百萬: 1e6, 億: 1e8, 亿: 1e8, 万: 1e4, 萬: 1e4, 千: 1e3 };
const WORD_UNITS: Record<string, number> = { billion: 1e9, million: 1e6, thousand: 1e3 };
const MONTHS = [
  ["january", "jan"],
  ["february", "feb"],
  ["march", "mar"],
  ["april", "apr"],
  ["may"],
  ["june", "jun"],
  ["july", "jul"],
  ["august", "aug"],
  ["september", "sept", "sep"],
  ["october", "oct"],
  ["november", "nov"],
  ["december", "dec"],
];
const MONTH_PATTERN = new RegExp(`\\b(${MONTHS.flat().join("|")})\\b\\.?`, "gi");

function parseNumberToken(token: string): number[] {
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(token)) return [Number(token.replace(/,/g, ""))];
  return token
    .split(",")
    .filter((part) => part !== "")
    .map((part) => Number(part.replace(/\.$/, "")))
    .filter((value) => Number.isFinite(value));
}

interface NumberPart {
  values: number[];
  unit: number;
  label: string;
}

// 숫자와 바로 뒤 단위(만·천·億·万 등)를 읽고, 단위로 이어진 수 표현("1만 5천", "1万5千")을 한 묶음으로 모은다.
function numberGroups(text: string, units: Record<string, number>): NumberPart[][] {
  const unitPattern = Object.keys(units).join("|");
  const normalized = withoutUrls(text.normalize("NFKC"));
  const groups: NumberPart[][] = [];
  let current: NumberPart[] = [];
  let lastEnd = -1;
  for (const match of normalized.matchAll(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${unitPattern})?`, "gi"))) {
    const start = match.index ?? 0;
    const unit = match[2] ? (units[match[2]] ?? units[match[2].toLowerCase()] ?? 1) : 1;
    const continues = current.length > 0 && current[current.length - 1].unit > 1 && /^\s*$/.test(normalized.slice(lastEnd, start));
    if (!continues && current.length > 0) {
      groups.push(current);
      current = [];
    }
    current.push({ values: parseNumberToken(match[1]), unit, label: match[0].trim() });
    lastEnd = start + match[0].length;
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function groupTotal(group: NumberPart[]) {
  return group.reduce((sum, part) => sum + (part.values[0] ?? 0) * part.unit, 0);
}

// 원문 숫자마다 인정하는 값: 그 숫자, 단위를 곱한 값, 이어진 수 표현의 합
function sourceNumbers(text: string): Array<{ allowed: Set<number>; label: string }> {
  return numberGroups(text, KOREAN_UNITS).flatMap((group) => {
    const total = groupTotal(group);
    return group.flatMap((part) =>
      part.values.map((value) => ({ allowed: new Set([value, value * part.unit, total]), label: part.label })),
    );
  });
}

function translationNumbers(text: string): Set<number> {
  const values = new Set<number>();
  for (const group of numberGroups(text, { ...CJK_UNITS, ...WORD_UNITS })) {
    values.add(groupTotal(group));
    for (const part of group) {
      for (const value of part.values) {
        values.add(value);
        values.add(value * part.unit);
      }
    }
  }
  for (const match of text.normalize("NFKC").matchAll(MONTH_PATTERN)) {
    const month = MONTHS.findIndex((names) => names.includes(match[1].toLowerCase()));
    if (month >= 0) values.add(month + 1);
  }
  return values;
}

function missingNumbers(source: string, text: string): string[] {
  const available = translationNumbers(text);
  return sourceNumbers(source)
    .filter((token) => ![...token.allowed].some((value) => available.has(value)))
    .map((token) => token.label);
}

// ─── 괄호 밖 한글 ───

function textOutsideParentheses(text: string) {
  let depth = 0;
  let outside = "";
  for (const char of withoutUrls(text)) {
    if (char === "(" || char === "（") {
      depth += 1;
      continue;
    }
    if ((char === ")" || char === "）") && depth > 0) {
      depth -= 1;
      continue;
    }
    if (depth === 0) outside += char;
  }
  return outside;
}

// ─── 생각 글 ───

const REASONING_PATTERNS: RegExp[] = [
  /<\/?think(?:ing)?>/i,
  /\b(?:the user|the source text|the original text|as an ai)\b/i,
  /\bI (?:will|need to|should|must|have to) (?:translate|keep|use|check|make sure)\b/i,
  /^\s*(?:here(?:'s| is| are)|below is|okay,|ok,|sure,|let me|let's)\b/im,
  /^\s*\*{0,2}(?:translation|translated text|thinking|thought process|analysis)\*{0,2}\s*[:：]/im,
  /(?:以下(?:は|に|が).{0,12}翻訳|翻訳(?:文|結果)\s*[:：])/,
  /(?:以下是.{0,12}(?:翻译|翻譯)|(?:翻译|翻譯|译文|譯文)(?:如下|[:：]))/,
];

// ─── 문장 수 ───

const ABBREVIATIONS =
  /\b(?:a\.m|p\.m|e\.g|i\.e|etc|vs|approx|mr|ms|mrs|dr|st|no|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|u\.s)\./gi;

export function countSentences(text: string): number {
  const cleaned = withoutUrls(text.normalize("NFKC"))
    .replace(ABBREVIATIONS, (match) => match.replace(/\./g, ""))
    .replace(/\d\.\d/g, "0")
    .replace(/\.{2,}|…+/g, ".");
  let count = 0;
  for (const line of cleaned.split("\n")) {
    const body = line.replace(/^\s*(?:#{1,6}|[-*+]|\d+[.)]|>|\|)\s*/, "").trim();
    if (!body) continue;
    const ends = body.match(/[.!?。！？](?=[\s"'”’」』)\]*_]*(?:\s|$))/g)?.length ?? 0;
    const tail = body.replace(/^.*[.!?。！？][\s"'”’」』)\]*_]*/, "").trim();
    count += ends + (tail && /[\p{L}\p{N}]/u.test(tail) ? 1 : 0);
  }
  return count;
}

// ─── Markdown 구조 ───

interface MarkdownShape {
  headings: string;
  listItems: number;
  tableRows: number;
  codeFences: number;
  links: number;
  images: number;
}

function markdownShape(text: string): MarkdownShape {
  const lines = text.split("\n");
  return {
    headings: lines
      .map((line) => line.match(/^\s*(#{1,6})\s/)?.[1].length)
      .filter((level): level is number => level !== undefined)
      .join(","),
    listItems: lines.filter((line) => /^\s*(?:[-*+]|\d+[.)])\s/.test(line)).length,
    tableRows: lines.filter((line) => /^\s*\|/.test(line)).length,
    codeFences: lines.filter((line) => /^\s*```/.test(line)).length,
    links: [...text.matchAll(/(?<!!)\[[^\]]*\]\([^)]+\)/g)].length,
    images: [...text.matchAll(/!\[[^\]]*\]\([^)]+\)/g)].length,
  };
}

const SHAPE_LABELS: Record<keyof MarkdownShape, string> = {
  headings: "제목",
  listItems: "목록 항목",
  tableRows: "표 줄",
  codeFences: "코드 블록 표시",
  links: "링크",
  images: "이미지",
};

function markdownProblems(source: string, text: string): string[] {
  const expected = markdownShape(source);
  const actual = markdownShape(text);
  return (Object.keys(expected) as Array<keyof MarkdownShape>)
    .filter((key) => expected[key] !== actual[key])
    .map((key) => `Markdown ${SHAPE_LABELS[key]}이 원문과 다릅니다(${expected[key] || 0} → ${actual[key] || 0}).`);
}

function excerpt(text: string) {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length > 40 ? `${compact.slice(0, 40)}…` : compact;
}

// 번역문의 문제 목록. 비어 있으면 통과다.
export function translationProblems(source: string, text: string, options: ValidationOptions): string[] {
  if (!text.trim()) return ["번역문이 비어 있습니다."];

  const problems: string[] = [];

  if (placeholders(source).join(",") !== placeholders(text).join(",")) {
    problems.push(`자리 표시가 원문과 다릅니다({${placeholders(source).join("}, {")}}).`);
  }

  const urls = new Set(extractUrls(text));
  const missingUrls = extractUrls(source).filter((url) => !urls.has(url));
  if (missingUrls.length > 0) problems.push(`주소가 빠졌거나 바뀌었습니다: ${missingUrls.join(", ")}`);

  const missing = missingNumbers(source, text);
  if (missing.length > 0) problems.push(`숫자가 빠졌거나 바뀌었습니다: ${missing.join(", ")}`);

  const outside = textOutsideParentheses(text);
  if (HANGUL.test(outside)) problems.push(`괄호 밖에 한글이 있습니다: ${excerpt(outside.match(/[^\n]*[\uAC00-\uD7A3][^\n]*/)?.[0] ?? outside)}`);

  if (REASONING_PATTERNS.some((pattern) => pattern.test(text)) && !REASONING_PATTERNS.some((pattern) => pattern.test(source))) {
    problems.push("생각 글이나 설명이 섞인 것 같습니다.");
  }
  if ([...text].length > [...source].length * 5 + 60) problems.push("번역문이 원문보다 지나치게 깁니다.");

  const markdown = options.markdown || source.includes("\n");
  const sourceSentences = countSentences(source);
  const textSentences = countSentences(text);
  const tolerance = Math.max(markdown ? 2 : 1, Math.ceil(sourceSentences * (markdown ? 0.25 : 0.2)));
  if (Math.abs(sourceSentences - textSentences) > tolerance) {
    problems.push(`문장 수가 원문과 다릅니다(${sourceSentences} → ${textSentences}).`);
  }

  if (markdown) problems.push(...markdownProblems(source, text));

  return problems;
}
