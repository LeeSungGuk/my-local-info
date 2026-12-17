// 번역 저장소. 언어마다 data/i18n/{언어}.json 하나에 원문 글자의 해시를 키로 번역을 둔다.
// 원문이 바뀌면 해시가 바뀌어 그 문장만 다시 번역하면 된다. 번역 파일을 만드는 일은 번역 파이프라인이 맡는다.
// I18N_DATA_DIR로 다른 폴더를 읽을 수 있다(테스트·검증 빌드용).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_LOCALE } from "./i18n-locales.ts";
import { MESSAGES, type MessageKey } from "./i18n-messages.ts";

export interface TranslationEntry {
  source: string;
  text: string;
}

export interface TranslationFile {
  entries: Record<string, TranslationEntry>;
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
  const filePath = path.join(dataDir, `${localeCode}.json`);
  if (existsSync(filePath)) {
    const file = JSON.parse(readFileSync(filePath, "utf8")) as TranslationFile;
    for (const [key, entry] of Object.entries(file.entries ?? {})) {
      if (entry && typeof entry.text === "string" && entry.text.trim() && sourceKey(entry.source) === key) {
        translations.set(key, entry.text);
      }
    }
  }
  cache.set(cacheKey, translations);
  return translations;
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
