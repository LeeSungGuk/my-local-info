import { BUILD_PLACEHOLDER_SEGMENT } from "@/lib/deploy-files";
import { getForeignPages } from "@/lib/i18n-pages";
import { getLocaleView, localizeBenefitList } from "@/lib/i18n-view";
import { getAllBenefits } from "@/lib/public-benefits";

export const dynamic = "force-static";
export const dynamicParams = false;

// 외국어판 혜택 필터가 처음 필터를 쓸 때 받는 파일(/{언어}/data/benefits.json).
// 번역된 혜택 카드만 목록 순서대로 담는다. 혜택 목록 외국어판이 있는 언어만 만든다.
export function generateStaticParams() {
  const locales = [...new Set(getForeignPages().filter((page) => page.kind === "benefits").map((page) => page.localeCode))];
  return locales.length > 0 ? locales.map((lang) => ({ lang })) : [{ lang: BUILD_PLACEHOLDER_SEGMENT }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const items = lang === BUILD_PLACEHOLDER_SEGMENT ? [] : localizeBenefitList(getLocaleView(lang), await getAllBenefits());
  return Response.json({ items });
}
