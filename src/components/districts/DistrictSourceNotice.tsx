import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { fillMessage } from "@/lib/i18n-messages";
import { getTranslator } from "@/lib/i18n-store";

// 외국어판은 행사·혜택 항목 번역과 함께 다음 PR에서 만든다. 지금은 한국어 글자를 메시지 목록에서 읽는다.
const t = getTranslator(DEFAULT_LOCALE);

interface DistrictSourceNoticeProps {
  eventCollectedAt?: string;
  benefitCollectedAt?: string;
}

export default function DistrictSourceNotice({
  eventCollectedAt,
  benefitCollectedAt,
}: DistrictSourceNoticeProps) {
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
