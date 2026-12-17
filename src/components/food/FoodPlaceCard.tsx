import type { FoodPlace } from "@/lib/food";
import { getFoodPlaceMapSearchUrl } from "@/lib/food";
import { formatLocaleDate } from "@/lib/i18n-dates";
import { DEFAULT_LOCALE } from "@/lib/i18n-locales";
import { formatMessage } from "@/lib/i18n-messages";
import { getTranslator } from "@/lib/i18n-store";

// 외국어판은 번역한 장소(localizeFoodPlace)와 한국어 원문 주소로 만든 지도 검색 주소(mapHref)를 넘긴다.
export default function FoodPlaceCard({
  place,
  localeCode = DEFAULT_LOCALE,
  mapHref = getFoodPlaceMapSearchUrl(place),
}: {
  place: FoodPlace;
  localeCode?: string;
  mapHref?: string;
}) {
  const t = getTranslator(localeCode);
  const address = place.roadAddress || place.address || t("food.noAddress");
  const updatedAt = place.updatedAt || place.licenseDate || "";

  return (
    <article className="food-place-card">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-600">
          {place.category}
        </span>
        <span className="flex items-center gap-1.5 text-slate-600">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          {place.status}
        </span>
      </div>
      <h3 className="mt-5 text-xl font-bold tracking-tight text-slate-950">
        {place.name}
      </h3>
      <p className="mt-2 text-xs font-medium text-sky-700">
        {[place.district, place.area].filter(Boolean).join(" · ")}
      </p>
      <p className="mt-4 text-sm leading-6 text-slate-600">
        {address}
      </p>
      <dl className="mt-auto grid gap-2 pt-6 text-xs text-slate-500">
        {place.licenseDate ? (
          <div className="flex items-center justify-between gap-3">
            <dt className="font-semibold text-slate-500">{t("food.licenseDate")}</dt>
            <dd className="font-bold text-slate-700">{formatLocaleDate(localeCode, place.licenseDate)}</dd>
          </div>
        ) : null}
        {updatedAt ? (
          <div className="flex items-center justify-between gap-3">
            <dt className="font-semibold text-slate-500">{t("food.dataUpdated")}</dt>
            <dd className="font-bold text-slate-700">{formatLocaleDate(localeCode, updatedAt)}</dd>
          </div>
        ) : null}
      </dl>
      <a
        href={mapHref}
        target="_blank"
        rel="noopener noreferrer"
        className="button-primary mt-6 self-start"
        aria-label={formatMessage(t("food.placeMapAria"), { name: place.name })}
      >
        {t("food.placeMapLink")}
        <span aria-hidden="true" className="ml-1">
          ↗
        </span>
      </a>
    </article>
  );
}
