// 페이지 화면(View)이 쓰는 언어별 도구. 한국어판과 외국어판이 같은 화면을 그리고, 한국어는 지금 화면과 같은 값을 쓴다.
// 행사·혜택·글 같은 항목은 화면에 보이는 칸이 모두 번역된 것만 외국어판 목록에 남긴다(번역된 항목만 보여 준다).
import { getBenefitHighlight, type BenefitHighlightShape } from "./benefit-utils.ts";
import { DEFAULT_LOCALE, getSiteLocale } from "./i18n-locales.ts";
import { getForeignPages, localizedHref, type ForeignPage } from "./i18n-pages.ts";
import { getSourceTranslator, getTranslator, translateText, type Translate } from "./i18n-store.ts";

export interface LocaleView {
  localeCode: string;
  langTag: string;
  isKorean: boolean;
  t: Translate;
  // 데이터의 한국어 원문을 번역한다. 외국어 페이지는 쓰는 원문이 모두 번역됐을 때만 만들므로(i18n-pages.ts) 보통 번역이 있다.
  ts: (source: string) => string;
  // 이 언어판이 있으면 그 주소, 없으면 한국어 주소
  href: (koreanHref: string) => string;
}

export function getLocaleView(localeCode: string, pages: ForeignPage[] = getForeignPages()): LocaleView {
  const isKorean = localeCode === DEFAULT_LOCALE;
  return {
    localeCode,
    langTag: getSiteLocale(localeCode)?.langTag ?? localeCode,
    isKorean,
    t: getTranslator(localeCode),
    ts: isKorean ? (source) => source : getSourceTranslator(localeCode),
    href: (koreanHref) => localizedHref(localeCode, koreanHref, pages),
  };
}

const HANGUL = /[\uAC00-\uD7A3]/;
const MISSING = Symbol("missing");

// 한글이 있는 글은 번역으로 바꾸고, 한글이 없는 글(주소, 숫자, 영문 이름)은 그대로 둔다.
function translateValue(localeCode: string, value: unknown): unknown {
  if (typeof value === "string") {
    return HANGUL.test(value) ? (translateText(localeCode, value) ?? MISSING) : value;
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => translateValue(localeCode, item));
    return items.includes(MISSING) ? MISSING : items;
  }
  return value;
}

// 항목의 칸을 이 언어로 바꾼 복사본. 한글이 있는 칸 중 하나라도 번역이 없으면 null이다. 한국어는 항목 그대로다.
export function localizeFields<T extends object>(localeCode: string, item: T, fields: readonly (keyof T)[]): T | null {
  if (localeCode === DEFAULT_LOCALE) return item;
  const localized = { ...item };
  for (const field of fields) {
    const value = translateValue(localeCode, item[field]);
    if (value === MISSING) return null;
    localized[field] = value as T[keyof T];
  }
  return localized;
}

export function localizeItems<T extends object>(localeCode: string, items: readonly T[], fields: readonly (keyof T)[]): T[] {
  return items.flatMap((item) => localizeFields(localeCode, item, fields) ?? []);
}

// 화면 카드가 보여 주는 칸. 번역 원문 목록(i18n-items.ts)이 이 칸을 모두 담는다.
// 카드에 보이지 않는 칸은 번역이 없어도 항목을 빼지 않도록 여기 넣지 않는다.
export const EVENT_CARD_FIELDS = ["title", "category", "district", "venue"] as const;
export const BENEFIT_CARD_FIELDS = ["title", "field", "district", "deadlineText"] as const;
export const POST_CARD_FIELDS = ["title", "summary", "category"] as const;
// 표지 그림이 있는 글 카드는 그림 설명도 보여 준다.
export const POST_COVER_CARD_FIELDS = [...POST_CARD_FIELDS, "coverAlt"] as const;

// 상시 신청 혜택의 카드는 마감 글 대신 "상시신청" 문구를 보여 주므로 마감 글은 보지 않는다.
export function benefitDeadlineFields<F extends string>(fields: readonly F[], benefit: { isAlwaysOpen: boolean }): readonly F[] {
  return benefit.isAlwaysOpen ? fields.filter((field) => field !== "deadlineText") : fields;
}

// 혜택 카드의 한 줄 소개까지 번역한 카드. 소개가 비면 빈 글이다.
export function localizeBenefitCard<
  T extends BenefitHighlightShape & Record<(typeof BENEFIT_CARD_FIELDS)[number], string> & { isAlwaysOpen: boolean },
>(localeCode: string, benefit: T): (T & { highlight: string }) | null {
  const localized = localizeFields(localeCode, benefit, benefitDeadlineFields(BENEFIT_CARD_FIELDS, benefit));
  if (!localized) return null;
  const highlight = translateValue(localeCode, getBenefitHighlight(benefit));
  return highlight === MISSING ? null : { ...localized, highlight: highlight as string };
}
