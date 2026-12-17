// 테스트용 번역 파일을 임시 폴더에 만든다. 번역문은 "[언어] 원문" 꼴이다.
// locales는 언어별로 번역할 메시지 접두사, sources는 언어별로 번역할 데이터 원문이다.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { MESSAGES, messageKeysWithPrefixes } from "./i18n-messages.ts";
import { sourceKey } from "./i18n-store.ts";

export function writeTranslationFixture(
  locales: Record<string, readonly string[]>,
  sources: Record<string, readonly string[]> = {},
): string {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-test-"));
  for (const localeCode of new Set([...Object.keys(locales), ...Object.keys(sources)])) {
    const texts = [
      ...messageKeysWithPrefixes(locales[localeCode] ?? []).map((key) => MESSAGES[key]),
      ...(sources[localeCode] ?? []),
    ];
    const entries = Object.fromEntries(
      texts.map((source) => [sourceKey(source), { source, text: `[${localeCode}] ${source}` }]),
    );
    writeFileSync(path.join(dir, `${localeCode}.json`), JSON.stringify({ entries }));
  }
  return dir;
}
