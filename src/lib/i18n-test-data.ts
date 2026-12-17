// 테스트용 번역 파일을 임시 폴더에 만든다. 번역문은 "[언어] 원문" 꼴이다.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { MESSAGES, messageKeysWithPrefixes } from "./i18n-messages.ts";
import { sourceKey } from "./i18n-store.ts";

export function writeTranslationFixture(locales: Record<string, readonly string[]>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "i18n-test-"));
  for (const [localeCode, prefixes] of Object.entries(locales)) {
    const entries = Object.fromEntries(
      messageKeysWithPrefixes(prefixes).map((key) => {
        const source = MESSAGES[key];
        return [sourceKey(source), { source, text: `[${localeCode}] ${source}` }];
      }),
    );
    writeFileSync(path.join(dir, `${localeCode}.json`), JSON.stringify({ entries }));
  }
  return dir;
}
