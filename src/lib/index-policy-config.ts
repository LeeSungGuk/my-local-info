// 색인 설정. 사이트맵(index-policy.ts)과 hreflang(i18n-pages.ts)이 함께 쓴다.
// node 테스트에서도 읽도록 상대 경로로만 가져온다. index-policy.ts가 그대로 다시 내보낸다.
import type { Metadata } from "next";
import { LANGUAGE_VERSIONS_META, languageVersionsMeta } from "./i18n-targets.ts";

// 사이트 안 이동과 링크 전달은 유지한다.
export const NOINDEX_ROBOTS = { index: false, follow: true } satisfies Metadata["robots"];

export interface ForeignIndexPolicy {
  // 모든 외국어에서 아직 색인하지 않는 외국어판 종류(i18n-pages.ts FOREIGN_PAGE_KINDS의 kind)
  noindexKinds: readonly string[];
  // 언어마다 따로 정할 때. 여기 적은 언어는 noindexKinds 대신 이 목록을 쓴다.
  noindexKindsByLocale: Readonly<Record<string, readonly string[]>>;
}

// 외국어판 색인 설정(키키 결정, 2026-12-18). 처음에는 좁게 열고 Search Console을 보며 단계별로 연다.
// 여기서 끈 외국어판은 noindex이고 사이트맵에 넣지 않으며, hreflang 쌍(한국어판 쪽 포함)에서도 뺀다. 사용자는 그대로 볼 수 있다.
// 켜 둔 종류는 한국어판 규칙을 따른다(한국어판이 noindex면 외국어판도 noindex).
// 예: 영어 행사 상세만 열려면 noindexKindsByLocale에 { en: [] }를 적는다.
// 종류: event = 행사 상세, post = 블로그 글
export const FOREIGN_INDEX_POLICY: ForeignIndexPolicy = {
  noindexKinds: ["event", "post"],
  noindexKindsByLocale: {},
};

export function isForeignKindIndexed(localeCode: string, kind: string, policy: ForeignIndexPolicy = FOREIGN_INDEX_POLICY): boolean {
  return !(policy.noindexKindsByLocale[localeCode] ?? policy.noindexKinds).includes(kind);
}

// noindex로 바꾼 metadata. noindex 페이지는 hreflang 쌍에 넣지 않으므로 언어별 주소를 뺀다(canonical은 둔다).
// 뺀 주소는 언어 메뉴가 계속 쓰도록 메뉴용 meta로 옮긴다.
export function withNoindex(metadata: Metadata): Metadata {
  if (!metadata.alternates) return { ...metadata, robots: NOINDEX_ROBOTS };
  const { languages } = metadata.alternates;
  const alternates = { ...metadata.alternates };
  delete alternates.languages;
  const menu =
    languages && !metadata.other?.[LANGUAGE_VERSIONS_META] ? { other: { ...metadata.other, ...languageVersionsMeta(languages) } } : {};
  return { ...metadata, robots: NOINDEX_ROBOTS, alternates, ...menu };
}
