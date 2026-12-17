import type { Metadata } from "next";
import Link from "@/components/SiteLink";
import FoodGuideCover from "@/components/design/FoodGuideCover";
import FoodIntentCard from "@/components/food/FoodIntentCard";
import FoodPlaceCard from "@/components/food/FoodPlaceCard";
import FoodSourceNotice from "@/components/food/FoodSourceNotice";
import {
  getAllFoodIntents,
  getAllFoodDistrictEditorials,
  getAllFoodPlaces,
  getFoodDistrictOverviews,
  getFoodIndex,
  getFoodPlaceMapSearchUrl,
  selectFeaturedFoodPlaces,
} from "@/lib/food";
import { formatMessage } from "@/lib/i18n-messages";
import { buildLocalizedPageMetadata } from "@/lib/i18n-pages";
import { FOOD_EDITORIAL_FIELDS, FOOD_INTENT_FIELDS, getLocaleView, localizeFoodPlaces, localizeItems } from "@/lib/i18n-view";

export function buildFoodMetadata(localeCode: string, koreanPath: string): Metadata {
  const { t } = getLocaleView(localeCode);
  return buildLocalizedPageMetadata(localeCode, koreanPath, {
    title: t("food.metaTitle"),
    description: t("food.metaDescription"),
  });
}

// 먹거리 페이지(/food/). 한국어 경로와 외국어 경로가 함께 쓴다.
// 외국어판은 음식점 후보를 번역된 곳 중에서 같은 기준으로 고르고, 카카오맵 검색은 한국어 원문으로 한다.
export default async function FoodView({ localeCode }: { localeCode: string; koreanPath: string }) {
  const L = getLocaleView(localeCode);
  const { t, ts } = L;
  const intents = localizeItems(localeCode, getAllFoodIntents(), FOOD_INTENT_FIELDS);
  const editorials = localizeItems(localeCode, getAllFoodDistrictEditorials(), FOOD_EDITORIAL_FIELDS);
  const districts = await getFoodDistrictOverviews();
  const guidedDistricts = districts.filter((district) => district.hasGuide);
  const foodIndex = await getFoodIndex();
  const allPlaces = await getAllFoodPlaces();
  const localizedPlaces = localizeFoodPlaces(localeCode, allPlaces);
  const places = selectFeaturedFoodPlaces(
    localizedPlaces ? allPlaces.filter((place) => localizedPlaces.has(place.id)) : allPlaces,
    12,
  );
  const placeTotal = localizedPlaces ? localizedPlaces.size : foodIndex.source.selectedCount;
  const count = (value: number) => value.toLocaleString(L.isKorean ? "ko-KR" : L.langTag);

  return (
    <div className="site-page min-h-screen">
      <section className="home-hero food-hero" aria-labelledby="food-title">
        <div className="hero-content">
          <p className="eyebrow">{t("food.eyebrow")}</p>
          <h1 id="food-title" className="hero-title">
            {t("food.heroLine1")}<br /><span className="hero-gradient">{t("food.heroLine2")}</span>
          </h1>
          <p className="hero-description">
            {t("food.heroDescriptionLine1")}{" "}<br className="hidden sm:block" />
            {t("food.heroDescriptionLine2")}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="#district-guides" className="button-primary">{`${t("food.pickDistrictGuide")} `}<span aria-hidden="true">↓</span></a>
            <a href="#food-places" className="button-secondary">{t("food.viewPlaces")}</a>
          </div>
          <nav aria-label={t("food.shortcutsLabel")} className="hero-shortcuts">
            <a href="#food-districts">{t("food.allDistrictsShortcut")}</a>
            <a href="#food-intents">{`${t("food.intentSearch")} `}<span aria-hidden="true" className="ml-1">↘</span></a>
          </nav>
        </div>
        <div className="hero-flyers">
          {editorials.slice(0, 4).map((editorial) => (
            <Link
              key={editorial.districtSlug}
              href={L.href(`/districts/${editorial.districtSlug}/food`)}
              className="hero-flyer"
              aria-label={formatMessage(t("food.coverLinkAria"), { district: editorial.districtName })}
            >
              <FoodGuideCover
                districtSlug={editorial.districtSlug}
                districtName={editorial.districtName}
                area={editorial.routeHints[0]}
                tagline={t("food.coverTagline")}
              />
            </Link>
          ))}
        </div>
      </section>

      <section id="district-guides" className="home-section" aria-labelledby="district-guides-title">
        <div className="home-section-top">
          <div>
            <h2 id="district-guides-title" className="section-heading">{t("food.guidesHeading")}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
              {t("food.guidesIntroLine1")}{" "}<br className="hidden sm:block" />
              {t("food.guidesIntroLine2")}
            </p>
          </div>
          <span className="food-count">
            {L.isKorean ? ["가이드 ", count(guidedDistricts.length)] : formatMessage(t("food.guideCount"), { count: count(guidedDistricts.length) })}
          </span>
        </div>
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {editorials.map((editorial) => (
            <Link key={editorial.districtSlug} href={L.href(`/districts/${editorial.districtSlug}/food`)} className="editorial-card food-editorial-card group">
              <FoodGuideCover
                districtSlug={editorial.districtSlug}
                districtName={editorial.districtName}
                area={editorial.routeHints[0]}
                tagline={t("food.coverTagline")}
              />
              <p className="mt-5 text-xs font-semibold text-sky-700">{editorial.districtName}</p>
              <h3 className="mt-2 text-lg font-bold leading-7 tracking-tight text-slate-950 group-hover:text-sky-800">{editorial.title}</h3>
              <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-500">{editorial.description}</p>
              <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 pb-5 text-xs leading-6 text-slate-600">
                {editorial.routeHints.map((hint) => <span key={hint}>{hint}</span>)}
              </div>
              <div className="mt-auto flex min-h-12 items-center justify-between border-t border-slate-200 pt-3 text-xs font-semibold text-slate-700">
                <span>{t("food.guideCardLink")}</span><span aria-hidden="true">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section id="food-districts" className="home-section" aria-labelledby="food-districts-title">
        <div className="home-section-top">
          <div>
            <h2 id="food-districts-title" className="section-heading">{t("food.districtsHeading")}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
              {t("food.districtsIntro")}
            </p>
          </div>
          <span className="food-count">
            {L.isKorean ? [count(districts.length), "개 구"] : formatMessage(t("food.districtCount"), { count: count(districts.length) })}
          </span>
        </div>
        <div className="grid grid-cols-2 border-t border-slate-200 sm:grid-cols-3 lg:grid-cols-5">
          {districts.map((district) => {
            const name = ts(district.name);
            const content = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-950">{name}</span>
                  <span aria-hidden="true" className="text-slate-400">{district.hasGuide ? "→" : "↗"}</span>
                </div>
                <span className="mt-2 block text-xs text-slate-500">
                  {L.isKorean
                    ? [count(district.placeCount), "곳 수집"]
                    : formatMessage(t("food.districtPlaceCount"), { count: count(district.placeCount) })}
                </span>
                <span className={`mt-3 block text-xs ${district.hasGuide ? "font-semibold text-sky-700" : "text-slate-500"}`}>
                  {district.hasGuide ? t("food.districtGuide") : t("food.districtMapSearch")}
                </span>
              </>
            );
            return district.linkType === "guide" ? (
              <Link key={district.name} href={L.href(district.href)} className="food-district-link">{content}</Link>
            ) : (
              <a key={district.name} href={district.href} target="_blank" rel="noopener noreferrer" className="food-district-link" aria-label={formatMessage(t("food.districtMapAria"), { district: name })}>{content}</a>
            );
          })}
        </div>
      </section>

      <section id="food-places" className="home-section" aria-labelledby="food-places-title">
        <div className="home-section-top">
          <div>
            <h2 id="food-places-title" className="section-heading">{t("food.placesHeading")}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
              {t("food.placesIntro")}
            </p>
          </div>
          {placeTotal > 0 ? (
            <span className="food-count">
              {L.isKorean ? ["전체 ", count(placeTotal), "곳"] : formatMessage(t("food.placesTotal"), { count: count(placeTotal) })}
            </span>
          ) : null}
        </div>
        {places.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {places.map((place) =>
              localizedPlaces ? (
                <FoodPlaceCard
                  key={place.id}
                  place={localizedPlaces.get(place.id) ?? place}
                  localeCode={localeCode}
                  mapHref={getFoodPlaceMapSearchUrl(place)}
                />
              ) : (
                <FoodPlaceCard key={place.id} place={place} />
              ),
            )}
          </div>
        ) : (
          <div className="food-empty-state">
            <h3 className="text-xl font-bold text-slate-950">{t("food.placesEmptyTitle")}</h3>
            <p className="mt-3 text-sm leading-7 text-slate-600">{t("food.placesEmptyBody")}</p>
          </div>
        )}
      </section>

      <section id="food-intents" className="home-section" aria-labelledby="food-intents-title">
        <div className="home-section-top">
          <div>
            <h2 id="food-intents-title" className="section-heading">{t("food.intentsHeading")}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-500">{t("food.intentsIntro")}</p>
          </div>
        </div>
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
          {intents.map((intent) => <FoodIntentCard key={intent.id} intent={intent} localeCode={localeCode} />)}
        </div>
      </section>
      <div className="home-section"><FoodSourceNotice source={foodIndex.source} localeCode={localeCode} /></div>
    </div>
  );
}
