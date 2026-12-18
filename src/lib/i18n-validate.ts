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
  // 틀렸다고 표시한 번역 조각(data/i18n/corrections.json). 번역문에 그대로 있으면 문제다.
  avoid?: ReadonlyArray<{ text: string; reason: string }>;
}

// ─── 검사 판 ───

// 검사를 고쳐 예전에 실패한 번역이 이제 통과할 수 있으면 판을 올리고 여기에 적는다.
// 실패 기록에는 그때의 판(check)을 남긴다. 판이 없는 기록은 1판이다.
// 고친 검사의 문제로 그 언어에서 예전 판에 실패한 원문은 다음 실행에서 한 번 다시 번역한다. 또 실패하면 새 판으로 적혀 다시 사지 않는다.
export const CHECK_CHANGES: ReadonlyArray<{ version: number; problem: string; locales: readonly string[]; note: string }> = [
  {
    version: 2,
    problem: "문장 수가 원문과 다릅니다",
    locales: ["ja", "zh-hans", "zh-hant"],
    note: "2026-12-18: 일본어·중국어 문장 끝(。, 한자·가나 앞의 !?)을 빈칸 없이도 센다.",
  },
];

export const CHECK_VERSION = Math.max(1, ...CHECK_CHANGES.map((change) => change.version));

// 그 뒤에 고친 검사의 문제로 실패한 기록인가
export function isOutdatedFailure(localeCode: string, failed: { problems: readonly string[]; check?: number }): boolean {
  const version = failed.check ?? 1;
  return CHECK_CHANGES.some(
    (change) =>
      change.version > version &&
      change.locales.includes(localeCode) &&
      failed.problems.some((problem) => problem.startsWith(change.problem)),
  );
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
  // 바로 뒤에 "월"이 붙은 숫자
  month: boolean;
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
    lastEnd = start + match[0].length;
    current.push({ values: parseNumberToken(match[1]), unit, label: match[0].trim(), month: /^\s*월/.test(normalized.slice(lastEnd)) });
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function groupTotal(group: NumberPart[]) {
  return group.reduce((sum, part) => sum + (part.values[0] ?? 0) * part.unit, 0);
}

interface SourceNumber {
  allowed: Set<number>;
  label: string;
  // 월 숫자는 영어 달 이름(December)으로 옮겨도 된다.
  month?: boolean;
}

// 점으로 쓴 날짜("2026.12.05", "2026. 12. 5.", "12.5.(금)")와 시각("18:30")은 소수나 한 덩어리 수가 아니다.
const DOTTED_YEAR_DATE = /(?<![\d.])(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?(?!\d)/g;
const DOTTED_MONTH_DAY = /(?<![\d.])(\d{1,2})\.\s*(\d{1,2})\.(?!\d)/g;
const CLOCK_TIME = /(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])/g;

function plainNumber(digits: string, month = false): SourceNumber {
  return { allowed: new Set([Number(digits)]), label: digits, ...(month ? { month } : {}) };
}

// 원문 숫자마다 인정하는 값. 단위가 붙은 수는 단위를 곱한 값이나 이어진 수 표현의 합만 인정한다(5천만 → 50,000,000).
// 24시간 시각은 12시간제로 옮겨도 되고(18:00 → 6:00 p.m., 00:25 → 12:25 a.m.), 정각의 ":00"은 빠져도 된다.
function sourceNumbers(text: string): SourceNumber[] {
  const tokens: SourceNumber[] = [];
  const rest = withoutUrls(text.normalize("NFKC"))
    .replace(DOTTED_YEAR_DATE, (_match, year: string, month: string, day: string) => {
      tokens.push(plainNumber(year), plainNumber(month, true), plainNumber(day));
      return " ";
    })
    .replace(DOTTED_MONTH_DAY, (_match, month: string, day: string) => {
      tokens.push(plainNumber(month, true), plainNumber(day));
      return " ";
    })
    .replace(CLOCK_TIME, (_match, hour: string, minute: string) => {
      const value = Number(hour);
      // 12시간제 시: 0시·24시는 12(a.m.), 13~23시는 1~11(p.m.)
      const twelveHour = value % 12 === 0 ? 12 : value % 12;
      tokens.push({ allowed: new Set([value, twelveHour]), label: `${hour}:${minute}` });
      if (minute !== "00") tokens.push(plainNumber(minute));
      return " ";
    });
  for (const group of numberGroups(rest, KOREAN_UNITS)) {
    const total = groupTotal(group);
    for (const part of group) {
      for (const value of part.values) {
        const allowed = new Set([part.unit > 1 ? value * part.unit : value, total]);
        tokens.push({ allowed, label: part.label, ...(part.month ? { month: true } : {}) });
      }
    }
  }
  return tokens;
}

function translationNumbers(text: string): { values: Set<number>; months: Set<number> } {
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
  const normalized = withoutUrls(text.normalize("NFKC"));
  // 번역문이 점 날짜를 그대로 두었을 때("12.5.")도 각 숫자를 찾을 수 있게 한다.
  for (const match of normalized.matchAll(/\d+(?:\.\s*\d+)+/g)) {
    for (const part of match[0].split(".")) values.add(Number(part.trim()));
  }
  const months = new Set<number>();
  for (const match of normalized.matchAll(MONTH_PATTERN)) {
    const month = MONTHS.findIndex((names) => names.includes(match[1].toLowerCase()));
    if (month >= 0) months.add(month + 1);
  }
  return { values, months };
}

function missingNumbers(source: string, text: string): string[] {
  const { values, months } = translationNumbers(text);
  return sourceNumbers(source)
    .filter((token) => ![...token.allowed].some((value) => values.has(value) || (token.month === true && months.has(value))))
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

// 번역에 대해 말하는 문장만 잡는다. "the user's consent", "Here is how to apply.", "Let's take a look." 같은 평범한 번역문은 통과한다.
const REASONING_PATTERNS: RegExp[] = [
  /<\/?think(?:ing)?>/i,
  /\b(?:the source text|the original (?:korean )?text|as an ai\b)/i,
  /\bthe user (?:wants|asked|is asking|requested|provided)\b/i,
  /\b(?:I(?:'ll| will| need to| should| must| have to| am going to)|let me) translate\b/i,
  /^\s*(?:here(?:'s| is| are)|below (?:is|are))\s+(?:the|your|my)\s+(?:\w+\s+)?translations?\b/im,
  /^\s*(?:okay|ok|sure|alright)[,.!]\s*(?:here|I(?:'ll| will)|let me)\b/im,
  /^\s*\*{0,2}(?:translation|translated text|thinking|thought process)\*{0,2}\s*[:：]/im,
  /^\s*(?:以下|下記)(?:は|が).{0,6}翻訳(?:文|結果)?(?:です|になります|[:：])/m,
  /^\s*翻訳(?:文|結果)\s*[:：]/m,
  /^\s*(?:以下是|下面是).{0,8}(?:翻译|翻譯|译文|譯文)(?:如下)?\s*(?:[:：。]|$)/m,
  /^\s*(?:译文|譯文|翻译结果|翻譯結果)\s*[:：]/m,
];

// ─── 문장 수 ───

const ABBREVIATIONS =
  /\b(?:a\.m|p\.m|e\.g|i\.e|etc|vs|approx|mr|ms|mrs|dr|st|no|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|u\.s)\./gi;

// 문장 끝. NFKC가 전각 ！？를 반각으로 바꾸므로 반각만 보면 된다.
// - 마침표·!?: 뒤에 닫는 따옴표·괄호가 있어도 되고, 그다음 빈칸이나 줄 끝이 와야 한다(한국어·영어).
// - 일본어·중국어 。: 빈칸 없이 다음 문장이 이어지므로 늘 문장 끝이다.
// - !?: 바로 뒤에 한자·가나나 여는 괄호가 오면 문장 끝이다("すごい!次は"). 닫는 괄호 뒤에 오는 말은 조사일 수 있어 세지 않는다(「すごい！」と言った).
const SENTENCE_END =
  /[.!?。](?=[\s"'”’」』)\]*_]*(?:\s|$))|。|[!?](?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}「『【《〈〔])/gu;

export function countSentences(text: string): number {
  const cleaned = withoutUrls(text.normalize("NFKC"))
    .replace(ABBREVIATIONS, (match) => match.replace(/\./g, ""))
    .replace(/\d\.\d/g, "0")
    .replace(/\.{2,}|…+/g, ".");
  let count = 0;
  for (const line of cleaned.split("\n")) {
    const body = line.replace(/^\s*(?:#{1,6}|[-*+]|\d+[.)]|>|\|)\s*/, "").trim();
    if (!body) continue;
    const ends = body.match(SENTENCE_END)?.length ?? 0;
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

  for (const { text: wrong, reason } of options.avoid ?? []) {
    if (text.includes(wrong)) problems.push(`틀렸다고 표시한 번역(${wrong})이 그대로 있습니다. ${reason}`);
  }

  return problems;
}
