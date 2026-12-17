import Link from "@/components/SiteLink";
import { fillMessage } from "@/lib/i18n-format";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { getLocaleView } from "@/lib/i18n-view";

// 홈 혜택 카드에 보이는 글. 외국어판은 번역된 글이고, 접수 기관은 보일 값이 없으면 빈 글이다(HomeView).
export interface HomeBenefitCard {
  id: string;
  title: string;
  field: string;
  district: string;
  provider: string;
  highlight: string;
  deadline: string;
  receptionAgency: string;
  href: string;
}

export default function HomeBenefitsSection({ benefits, localeCode = DEFAULT_LOCALE }: { benefits: HomeBenefitCard[]; localeCode?: string }) {
  const { t } = getLocaleView(localeCode);
  if (benefits.length === 0) {
    return <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">{t("home.benefitsEmpty")}</div>;
  }
  return (
    <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
      {benefits.map((benefit, index) => (
        <article key={benefit.id} className="group flex min-w-0 gap-5 border-t border-slate-200 py-6">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 font-serif text-sm text-sky-600">0{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-blue-700">{benefit.field} <span className="mx-1 text-slate-300">/</span> {benefit.district}</p>
            <h3 className="mt-2 text-base font-bold leading-7 tracking-tight"><Link href={benefit.href} className="hover:text-blue-700">{benefit.title}</Link></h3>
            <p className="mt-2 text-xs text-slate-500">{benefit.provider}</p>
            <p className="mt-3 line-clamp-2 text-sm leading-7 text-slate-600">{benefit.highlight}</p>
            <p className="mt-3 text-xs leading-6 text-slate-500">{fillMessage(t("home.benefitPeriod"), { deadline: benefit.deadline })}</p>
            {benefit.receptionAgency ? <p className="text-xs leading-6 text-slate-500">{fillMessage(t("home.benefitAgency"), { agency: benefit.receptionAgency })}</p> : null}
            <Link href={benefit.href} className="section-link mt-2">{`${t("home.readMore")} `}<span aria-hidden="true">→</span></Link>
          </div>
        </article>
      ))}
    </div>
  );
}
