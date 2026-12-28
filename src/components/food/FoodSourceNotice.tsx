import type { FoodSource } from "@/lib/food";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { formatMessage } from "@/lib/i18n-messages";
import { getTranslator, translateText } from "@/lib/i18n-store";

// 외국어판의 수집 주기("매일 오전 7시 30분")는 번역이 있을 때만 수집일 뒤에 붙인다.
export default function FoodSourceNotice({ source, localeCode = DEFAULT_LOCALE }: { source?: FoodSource; localeCode?: string }) {
  const t = getTranslator(localeCode);
  const collectedAt = source?.collectedAt ? source.collectedAt.slice(0, 10) : "";
  const isKorean = localeCode === DEFAULT_LOCALE;
  const schedule = source?.syncSchedule ? translateText(localeCode, source.syncSchedule) : undefined;

  return (
    <aside className="food-source-notice">
      <div>
        <h2 className="mt-3 text-lg font-bold text-slate-900">{t("food.noticeTitle")}</h2>
      </div>
      <div className="text-sm leading-7 text-slate-600">
        <p>
          {t("food.noticeBody")}
        </p>
        {collectedAt ? (
          <p data-change-ignore className="mt-2 text-xs font-semibold text-slate-500">
            {isKorean
              ? ["최근 수집일: ", collectedAt, " · ", source?.syncSchedule]
              : [formatMessage(t("food.collectedAt"), { date: formatLocaleDate(localeCode, collectedAt) }), ...(schedule ? [schedule] : [])].join(" · ")}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
