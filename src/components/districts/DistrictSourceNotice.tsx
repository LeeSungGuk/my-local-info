import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { fillMessage } from "@/lib/i18n-messages";
import { getTranslator } from "@/lib/i18n-store";

interface DistrictSourceNoticeProps {
  eventCollectedAt?: string;
  benefitCollectedAt?: string;
  localeCode?: string;
}

// 수집 시각은 데이터에 적힌 값(ISO 시각) 그대로 보여 준다.
export default function DistrictSourceNotice({
  eventCollectedAt,
  benefitCollectedAt,
  localeCode = DEFAULT_LOCALE,
}: DistrictSourceNoticeProps) {
  const t = getTranslator(localeCode);
  return (
    <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-600">
      <p className="font-bold text-slate-900">{t("district.sourceNoticeTitle")}</p>
      <p className="mt-2">{t("district.sourceNoticeBody")}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-500">
        {eventCollectedAt ? (
          <span>{fillMessage(t("district.sourceNoticeEvents"), { date: eventCollectedAt })}</span>
        ) : null}
        {benefitCollectedAt ? (
          <span>{fillMessage(t("district.sourceNoticeBenefits"), { date: benefitCollectedAt })}</span>
        ) : null}
      </div>
    </aside>
  );
}
