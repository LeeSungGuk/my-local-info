// 다시 번역할 번역 표시. 사람이 번역 검토에서 찾은 뜻 틀림을 data/i18n/corrections.json에 적는다.
// 번역문에 틀린 조각(wrong)이 남아 있는 동안 다음 번역 실행이 그 번역을 다시 번역한다. 새 번역문에 그 조각이 없으면 표시가 풀린다.
// 새 번역문에도 틀린 조각이 있으면 검사(i18n-validate.ts)가 이유를 알려 주며 한 번 더 번역하고, 또 남으면 실패로 적어 같은 표시로 다시 사지 않는다.
// 원문이 바뀌면 키가 바뀌므로 그 표시는 더 쓰이지 않는다. 풀린 표시는 지워도 된다.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { FOREIGN_LOCALES } from "./i18n-locales.ts";

export interface TranslationCorrection {
  locale: string;
  // 번역 파일의 키(원문 해시, sourceKey)
  key: string;
  // 지금 번역문에 있는 틀린 조각
  wrong: string;
  // 무엇이 틀렸는지. 다시 번역할 때 번역기에 알려 준다.
  reason: string;
  addedOn: string;
}

export interface TranslationCorrections {
  items: TranslationCorrection[];
}

export const CORRECTIONS_PATH = path.join(process.cwd(), "data", "i18n", "corrections.json");

export function readCorrections(filePath = CORRECTIONS_PATH): TranslationCorrection[] {
  if (!existsSync(filePath)) return [];
  return (JSON.parse(readFileSync(filePath, "utf8")) as TranslationCorrections).items ?? [];
}

export function correctionsFor(corrections: readonly TranslationCorrection[], localeCode: string, key: string) {
  return corrections.filter((item) => item.locale === localeCode && item.key === key);
}

// 표시의 지문. 다시 번역하다 실패하면 실패 기록에 남겨 같은 표시로 다시 사지 않는다.
// 틀린 조각이나 이유를 고치면 지문이 바뀌어 한 번 더 번역한다.
export function correctionFingerprint(item: Pick<TranslationCorrection, "wrong" | "reason">): string {
  return createHash("sha256").update(`${item.wrong}\n${item.reason}`).digest("hex").slice(0, 8);
}

// 형식 오류를 모두 찾는다. 빈 배열이면 쓸 수 있다.
export function correctionProblems(corrections: readonly TranslationCorrection[]): string[] {
  const localeCodes = new Set(FOREIGN_LOCALES.map((locale) => locale.code));
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const [index, item] of corrections.entries()) {
    const label = `${index + 1}번(${item?.locale} ${item?.key})`;
    if (!localeCodes.has(item?.locale)) problems.push(`${label}: 사이트 외국어가 아닙니다.`);
    if (!/^[0-9a-f]{16}$/.test(item?.key ?? "")) problems.push(`${label}: 키가 원문 해시 16자가 아닙니다.`);
    if (!item?.wrong?.trim()) problems.push(`${label}: 틀린 조각이 없습니다.`);
    if (!item?.reason?.trim()) problems.push(`${label}: 이유가 없습니다.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item?.addedOn ?? "")) problems.push(`${label}: 적은 날짜가 없습니다.`);
    const id = `${item?.locale}\0${item?.key}\0${item?.wrong}`;
    if (seen.has(id)) problems.push(`${label}: 같은 표시가 두 번 있습니다.`);
    seen.add(id);
  }
  return problems;
}
