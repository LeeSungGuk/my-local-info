// 번역 저장소. 언어마다 data/i18n/{언어}.json 하나에 원문 글자의 해시를 키로 번역을 둔다.
// 원문이 바뀌면 해시가 바뀌어 그 문장만 다시 번역하면 된다. 번역 파일을 만드는 일은 번역 파이프라인이 맡는다.
// I18N_DATA_DIR로 다른 폴더를 읽을 수 있다(테스트·검증 빌드용).
// 번역 파일이 깨져 있어도 한국어 빌드는 멈추지 않는다. 그 언어는 번역이 없는 것으로 본다.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_LOCALE } from "./i18n-locales.ts";
import { MESSAGES, type MessageKey } from "./i18n-messages.ts";

export interface TranslationEntry {
  source: string;
  text: string;
  // 이 번역이 맞춘 용어집 표기의 지문(용어집 retranslate에 그 언어가 있는 용어만, i18n-glossary.ts)
  glossary?: string[];
}

// 검사를 두 번 통과하지 못한 원문. 원문이 그대로면 다음 실행에서도 건너뛴다(--retry-failed로 다시 시도).
// 검사 판(check)이 그 뒤에 고친 검사의 문제거나, 맞춰야 할 용어집 지문이 바뀌거나, 남은 틀린 번역 표시를 새로 적으면
// 다음 실행에서 한 번 다시 번역한다(i18n-translate.ts).
export interface FailedTranslation {
  source: string;
  problems: string[];
  failedOn: string;
  // 실패를 적은 검사 판(i18n-validate.ts CHECK_VERSION). 없으면 1판이다.
  check?: number;
  // 그때 맞추려던 용어집 지문
  glossary?: string[];
  // 그때 알려 준 틀린 번역 표시의 지문(i18n-corrections.ts)
  corrections?: string[];
}

export interface TranslationFile {
  entries: Record<string, TranslationEntry>;
  failed?: Record<string, FailedTranslation>;
}

export function sourceKey(source: string): string {
  return createHash("sha256").update(source).digest("hex").slice(0, 16);
}

const DEFAULT_I18N_DATA_DIR = path.join(process.cwd(), "data", "i18n");

export function getI18nDataDir(): string {
  const override = process.env.I18N_DATA_DIR;
  return override ? path.resolve(/* turbopackIgnore: true */ override) : DEFAULT_I18N_DATA_DIR;
}

const cache = new Map<string, Map<string, string>>();

// 원문이 같은지 다시 확인해 해시 충돌이나 손으로 고친 원문을 거른다.
export function readTranslations(localeCode: string, dataDir = getI18nDataDir()): Map<string, string> {
  const cacheKey = `${dataDir}\0${localeCode}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const translations = new Map<string, string>();
  for (const [key, entry] of Object.entries(readTranslationFile(localeCode, dataDir).entries)) {
    if (entry && typeof entry.text === "string" && entry.text.trim() && sourceKey(entry.source) === key) {
      translations.set(key, entry.text);
    }
  }
  cache.set(cacheKey, translations);
  return translations;
}

function translationFilePath(localeCode: string, dataDir: string) {
  return path.join(dataDir, `${localeCode}.json`);
}

// 번역 파일 전체(번역과 실패 기록). 파일이 없거나 읽을 수 없으면 빈 파일로 본다.
export function readTranslationFile(localeCode: string, dataDir = getI18nDataDir()): Required<TranslationFile> {
  const filePath = translationFilePath(localeCode, dataDir);
  if (!existsSync(filePath)) return { entries: {}, failed: {} };
  try {
    const file = JSON.parse(readFileSync(filePath, "utf8")) as Partial<TranslationFile> | null;
    const entries = file && typeof file.entries === "object" && file.entries ? file.entries : {};
    const failed = file && typeof file.failed === "object" && file.failed ? file.failed : {};
    return { entries, failed };
  } catch {
    console.warn(`[i18n] ${localeCode}.json을 읽지 못해 이 언어는 번역이 없는 것으로 봅니다.`);
    return { entries: {}, failed: {} };
  }
}

function sortByKey<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

// 키 순서로 정렬해 쓴다(변경 비교가 쉽게). 임시 파일에 쓴 뒤 바꿔 끼워 중간에 멈춰도 파일이 깨지지 않는다.
export function writeTranslationFile(localeCode: string, file: TranslationFile, dataDir = getI18nDataDir()) {
  const filePath = translationFilePath(localeCode, dataDir);
  const body: TranslationFile = { entries: sortByKey(file.entries) };
  if (file.failed && Object.keys(file.failed).length > 0) body.failed = sortByKey(file.failed);
  const tempPath = `${filePath}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify(body, null, 1)}\n`);
  renameSync(tempPath, filePath);
  cache.delete(`${dataDir}\0${localeCode}`);
}

export function translateText(localeCode: string, source: string): string | undefined {
  if (localeCode === DEFAULT_LOCALE) return source;
  return readTranslations(localeCode).get(sourceKey(source));
}

export function hasTranslations(localeCode: string, sources: readonly string[]): boolean {
  return sources.every((source) => translateText(localeCode, source) !== undefined);
}

export type Translate = (key: MessageKey) => string;

// 데이터 파일(개인정보 표, 구 소개 등)의 한국어 원문을 그대로 키로 번역한다. 번역이 없으면 원문을 돌려준다.
export function getSourceTranslator(localeCode: string): (source: string) => string {
  return (source) => translateText(localeCode, source) ?? source;
}

// 번역이 없는 글자는 한국어 원문을 돌려준다. 외국어 페이지는 필요한 글자가 모두 있을 때만 만들므로(i18n-pages.ts) 보통 일어나지 않는다.
export function getTranslator(localeCode: string): Translate {
  return (key) => translateText(localeCode, MESSAGES[key]) ?? MESSAGES[key];
}
