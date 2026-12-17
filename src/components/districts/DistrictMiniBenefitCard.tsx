import Link from "@/components/SiteLink";
import { formatBenefitDeadline, getBenefitHighlight } from "@/lib/benefit-utils";
import type { PublicBenefitSummary } from "@/lib/public-benefits";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getTranslator } from "@/lib/i18n-store";

// 외국어판은 행사·혜택 항목 번역과 함께 다음 PR에서 만든다. 지금은 한국어 글자를 메시지 목록에서 읽는다.
const t = getTranslator(DEFAULT_LOCALE);

export default function DistrictMiniBenefitCard({
  benefit,
}: {
  benefit: PublicBenefitSummary;
}) {
  return (
    <article className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition-all hover:border-blue-200 hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
          {benefit.field || t("district.benefitFallbackField")}
        </span>
        <span className="rounded-full bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {benefit.district || t("district.fallbackPlace")}
        </span>
      </div>

      <h3 className="mt-3 line-clamp-2 text-base font-bold leading-6 text-slate-950">
        <Link href={`/benefits/${benefit.id}`} className="hover:text-blue-700">
          {benefit.title}
        </Link>
      </h3>
      <p className="mt-2 text-sm font-semibold text-blue-700">
        {formatBenefitDeadline(benefit)}
      </p>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
        {getBenefitHighlight(benefit)}
      </p>

      <Link
        href={`/benefits/${benefit.id}`}
        className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-blue-700 transition-colors hover:text-blue-900"
      >
        {t("district.moreLink")}
        <span aria-hidden="true" className="ml-1">
          →
        </span>
      </Link>
    </article>
  );
}
