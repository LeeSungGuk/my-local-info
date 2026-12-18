import assert from "node:assert/strict";
import test from "node:test";
import { SEOUL_DISTRICTS } from "./districts.ts";
import { glossaryFingerprint, glossaryProblems, readGlossary, requiredGlossaryMarks, type Glossary } from "./i18n-glossary.ts";
import { FOREIGN_LOCALES } from "./i18n-locales.ts";

test("the glossary file has no format problems", () => {
  assert.deepEqual(glossaryProblems(readGlossary()), []);
});

test("the glossary covers every Seoul district and the names the owner asked for", () => {
  const glossary = readGlossary();
  const known = new Set(glossary.terms.flatMap((term) => [term.ko, ...(term.aliases ?? [])]));

  for (const district of SEOUL_DISTRICTS) {
    assert.ok(known.has(district.name), `${district.name} 용어가 없습니다.`);
  }
  for (const name of ["국립극장 하늘극장", "북서울꿈의숲아트센터", "신인류", "서울시티", "서울도서관", "생각마루"]) {
    assert.ok(known.has(name), `${name} 용어가 없습니다.`);
  }
  assert.equal(glossary.terms.filter((term) => term.category === "district").length, 25);
});

test("glossaryProblems reports broken terms and sources", () => {
  const broken: Glossary = {
    sources: { a: { name: "출처", url: "http://example.com" } },
    terms: [
      {
        ko: "종로구",
        category: "district",
        names: { en: "Jongno-gu", fr: "Jongno", ja: "종로" },
        sources: [{ id: "missing", term: "종로구", url: "https://example.com", checkedOn: "어제" }],
      },
      { ko: "종로구", category: "street" as never, names: {}, sources: [] },
    ],
  };

  assert.deepEqual(glossaryProblems(broken), [
    "출처 a: https 주소가 아닙니다.",
    "종로구: 사이트 외국어가 아닌 fr 표기가 있습니다.",
    "종로구: ja 표기에 한글이 있습니다.",
    "종로구: 출처 목록에 없는 missing",
    "종로구: 확인 날짜가 없습니다.",
    "종로구: 알 수 없는 분류 street",
    '종로구: "종로구"이(가) 종로구와 겹칩니다.',
    "종로구: 외국어 표기가 없습니다.",
    "종로구: 출처가 없습니다.",
  ]);
});

test("the site name in the glossary matches the fixed site name of every foreign language", () => {
  const site = readGlossary().terms.find((term) => term.ko === "서울시티");
  for (const locale of FOREIGN_LOCALES) assert.equal(site?.names[locale.code], locale.siteName, locale.code);
});

test("glossaryProblems reports languages to retranslate that are unknown or have no name", () => {
  const glossary: Glossary = {
    sources: { a: { name: "출처", url: "https://example.com" } },
    terms: [
      {
        ko: "서울시티",
        category: "site",
        names: { en: "Seoulcity", "zh-hans": "Seoulcity" },
        sources: [{ id: "a", term: "서울시티", url: "https://example.com", checkedOn: "2026-12-18" }],
        retranslate: ["en", "zh-hant", "ja", "fr"],
      },
    ],
  };

  assert.deepEqual(glossaryProblems(glossary), [
    "서울시티: 다시 번역할 언어 ja의 표기가 없습니다.",
    "서울시티: 다시 번역할 언어 fr는 사이트 외국어가 아닙니다.",
  ]);
});

test("a glossary fingerprint changes with the name, and only marked terms found in the source are required", () => {
  const term = { ko: "생각마루", category: "place" as const, names: { en: "Saenggak Maru" }, sources: [], retranslate: ["en"] };
  const glossary: Glossary = { sources: {}, terms: [term] };

  assert.match(glossaryFingerprint(term, "en") ?? "", /^[0-9a-f]{8}$/);
  assert.notEqual(glossaryFingerprint(term, "en"), glossaryFingerprint({ ...term, names: { en: "Saenggangmaru" } }, "en"));
  assert.deepEqual(requiredGlossaryMarks(glossary, "en", "서울도서관 생각마루"), [glossaryFingerprint(term, "en")]);
  assert.deepEqual(requiredGlossaryMarks(glossary, "en", "서울도서관"), []);
  assert.deepEqual(requiredGlossaryMarks(glossary, "ja", "서울도서관 생각마루"), []);
});
