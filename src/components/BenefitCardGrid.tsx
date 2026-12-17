import Link from "@/components/SiteLink";
import type { PublicBenefitSummary } from "@/lib/public-benefits";
import { formatBenefitDeadline, getBenefitHighlight } from "@/lib/benefit-utils";
import { isMeaningfulFactValue } from "@/lib/detail-facts";
import type { LocalizedBenefitCard } from "@/lib/i18n-view";
import { BENEFITS_MESSAGES, type BenefitCardText } from "@/lib/messages/benefits";

const KOREAN_TEXT: BenefitCardText = {
  "benefits.applyPeriod": BENEFITS_MESSAGES["benefits.applyPeriod"],
  "benefits.receptionAgency": BENEFITS_MESSAGES["benefits.receptionAgency"],
  "benefits.readMore": BENEFITS_MESSAGES["benefits.readMore"],
};

// 외국어판 카드는 서버가 번역한 글과 마감 표기를 들고 온다(i18n-view.ts). 한국어 카드는 원문에서 만든다.
function isLocalizedCard(benefit: PublicBenefitSummary | LocalizedBenefitCard): benefit is LocalizedBenefitCard {
  return "deadlineLabel" in benefit;
}

function cardView(benefit: PublicBenefitSummary | LocalizedBenefitCard) {
  if (isLocalizedCard(benefit)) {
    return {
      field: benefit.fieldLabel,
      district: benefit.districtLabel,
      highlight: benefit.highlight,
      deadline: benefit.deadlineLabel,
      receptionAgency: benefit.receptionAgency || null,
    };
  }
  return {
    field: benefit.field,
    district: benefit.district,
    highlight: getBenefitHighlight(benefit),
    deadline: formatBenefitDeadline(benefit),
    receptionAgency: isMeaningfulFactValue(benefit.receptionAgency) ? benefit.receptionAgency : null,
  };
}

export default function BenefitCardGrid({
  benefits,
  text = KOREAN_TEXT,
}: {
  benefits: Array<PublicBenefitSummary | LocalizedBenefitCard>;
  text?: BenefitCardText;
}) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-2">
      {benefits.map((benefit, index) => {
        const card = cardView(benefit);
        return (
        <article
          key={benefit.id}
          className={`${index >= 4 ? "deferred-card " : ""}overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(64,48,31,0.08)]`}
        >
          <div className="h-px bg-slate-200" />
          <div className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {card.field}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {card.district}
              </span>
            </div>

            <h3 className="mt-4 line-clamp-2 text-xl font-bold leading-snug text-slate-900">
              {benefit.title}
            </h3>

            <p className="mt-2 text-sm font-medium text-slate-500">{benefit.provider}</p>

            <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">
              {card.highlight}
            </p>

            <dl className="mt-5 space-y-1 border-t border-slate-200 pt-4 text-sm text-slate-700">
              <div className="flex gap-2">
                <dt className="shrink-0 font-semibold text-slate-500">{text["benefits.applyPeriod"]}</dt>
                <dd>{card.deadline}</dd>
              </div>
              {card.receptionAgency ? (
                <div className="flex gap-2">
                  <dt className="shrink-0 font-semibold text-slate-500">{text["benefits.receptionAgency"]}</dt>
                  <dd>{card.receptionAgency}</dd>
                </div>
              ) : null}
            </dl>

            <Link
              href={`/benefits/${benefit.id}`}
              className="mt-6 inline-flex items-center text-sm font-semibold text-blue-700 transition-colors hover:text-blue-800"
            >
              {text["benefits.readMore"]}
              <svg aria-hidden="true" className="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </article>
        );
      })}
    </div>
  );
}
