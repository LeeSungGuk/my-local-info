// 고유명사 용어집. 구·역·궁궐·시장·박물관·공연장·축제 이름의 공식 외국어 표기와 출처를 data/i18n/glossary.json에 둔다.
// 번역 도구가 이 표기를 그대로 쓰게 하고 번역문 검사에도 쓴다. 공식 표기를 찾지 못한 언어는 비워 둔다.
// 표기는 출처에 적힌 그대로 옮기고, 출처 행을 다듬어 옮긴 경우는 note에 적는다.
import { readFileSync } from "node:fs";
import path from "node:path";
import { FOREIGN_LOCALES } from "./i18n-locales.ts";

export const GLOSSARY_CATEGORIES = [
  "district",
  "station",
  "palace",
  "market",
  "museum",
  "venue",
  "place",
  "festival",
  "artist",
] as const;

export type GlossaryCategory = (typeof GLOSSARY_CATEGORIES)[number];

export interface GlossarySource {
  name: string;
  url: string;
  license?: string;
}

export interface GlossaryTermSource {
  // sources의 키
  id: string;
  // 출처에서 찾은 이름
  term: string;
  url: string;
  // 출처에서 표기를 확인한 날(YYYY-MM-DD)
  checkedOn: string;
}

export interface GlossaryTerm {
  ko: string;
  category: GlossaryCategory;
  // 글에서 같은 대상을 가리키는 다른 한국어 이름
  aliases?: string[];
  // 언어 코드(i18n-locales.ts)마다 공식 표기
  names: Record<string, string>;
  sources: GlossaryTermSource[];
  note?: string;
}

export interface Glossary {
  sources: Record<string, GlossarySource>;
  terms: GlossaryTerm[];
}

export const GLOSSARY_PATH = path.join(process.cwd(), "data", "i18n", "glossary.json");

export function readGlossary(filePath = GLOSSARY_PATH): Glossary {
  return JSON.parse(readFileSync(filePath, "utf8")) as Glossary;
}

const HANGUL = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/;

function isHttpsUrl(value: unknown): boolean {
  return typeof value === "string" && /^https:\/\/[^\s]+$/.test(value);
}

// 용어집 형식 오류를 모두 찾는다. 빈 배열이면 쓸 수 있다.
export function glossaryProblems(glossary: Glossary): string[] {
  const problems: string[] = [];
  const localeCodes = new Set(FOREIGN_LOCALES.map((locale) => locale.code));
  const categories = new Set<string>(GLOSSARY_CATEGORIES);

  for (const [id, source] of Object.entries(glossary.sources ?? {})) {
    if (!source?.name?.trim()) problems.push(`출처 ${id}: 이름이 없습니다.`);
    if (!isHttpsUrl(source?.url)) problems.push(`출처 ${id}: https 주소가 아닙니다.`);
  }

  const seen = new Map<string, string>();
  for (const term of glossary.terms ?? []) {
    const label = term?.ko || "(이름 없음)";
    if (!term?.ko?.trim()) problems.push(`${label}: 한국어 이름이 없습니다.`);
    if (!categories.has(term?.category)) problems.push(`${label}: 알 수 없는 분류 ${term?.category}`);

    for (const name of [term?.ko, ...(term?.aliases ?? [])]) {
      if (!name) continue;
      const owner = seen.get(name);
      if (owner) problems.push(`${label}: "${name}"이(가) ${owner}와 겹칩니다.`);
      else seen.set(name, label);
    }

    const names = Object.entries(term?.names ?? {});
    if (names.length === 0) problems.push(`${label}: 외국어 표기가 없습니다.`);
    for (const [code, value] of names) {
      if (!localeCodes.has(code)) problems.push(`${label}: 사이트 외국어가 아닌 ${code} 표기가 있습니다.`);
      if (typeof value !== "string" || !value.trim()) problems.push(`${label}: ${code} 표기가 비었습니다.`);
      else if (HANGUL.test(value)) problems.push(`${label}: ${code} 표기에 한글이 있습니다.`);
    }

    if (!term?.sources?.length) problems.push(`${label}: 출처가 없습니다.`);
    for (const ref of term?.sources ?? []) {
      if (!glossary.sources?.[ref.id]) problems.push(`${label}: 출처 목록에 없는 ${ref.id}`);
      if (!ref.term?.trim()) problems.push(`${label}: 출처에서 찾은 이름이 없습니다.`);
      if (!isHttpsUrl(ref.url)) problems.push(`${label}: 출처 주소가 https 주소가 아닙니다.`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ref.checkedOn ?? "")) problems.push(`${label}: 확인 날짜가 없습니다.`);
    }
  }

  return problems;
}
